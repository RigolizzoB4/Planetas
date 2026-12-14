"""
Backend API Tests for Solar System B4 Application
Tests: Health check, Objects CRUD, Scene endpoints, Textures serving
"""
import asyncio
import sys
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

import pytest
import requests


class TestHealthEndpoints:
    """Health and status endpoint tests"""

    def test_root_endpoint(self, base_url):
        """Test root API endpoint returns API info"""
        response = requests.get(f"{base_url}/api/")
        assert response.status_code == 200
        data = response.json()
        assert "message" in data
        assert "version" in data
        print(f"Root endpoint OK: {data}")

    def test_health_endpoint(self, base_url):
        """Test health check endpoint"""
        response = requests.get(f"{base_url}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert "timestamp" in data
        print(f"Health check OK: {data}")


class TestObjectsAPI:
    """Objects CRUD endpoint tests"""

    def test_get_all_objects(self, base_url):
        """Test GET /api/objects returns solar system objects"""
        response = requests.get(f"{base_url}/api/objects")
        assert response.status_code == 200
        objects = response.json()

        # Should return a list of objects
        assert isinstance(objects, list)
        assert len(objects) > 0, "Objects list should not be empty"

        # Verify structure of first object
        first_obj = objects[0]
        assert "id" in first_obj
        assert "name" in first_obj
        assert "type" in first_obj

        # Verify we have Sun, planets, and satellites
        obj_names = [obj["name"] for obj in objects]
        assert "Sun" in obj_names, "Sun should be in objects"
        assert "Earth" in obj_names, "Earth should be in objects"
        assert "Saturn" in obj_names, "Saturn should be in objects"

        # Count by type
        types = [obj["type"] for obj in objects]
        assert "sun" in types
        assert "planet" in types
        assert "satellite" in types
        print(f"Found {len(objects)} objects with types: {set(types)}")

    def test_get_object_by_id(self, base_url):
        """Test GET /api/objects/{id} returns single object"""
        # First get all objects to get an ID
        response = requests.get(f"{base_url}/api/objects")
        objects = response.json()

        # Get first object by ID
        first_obj = objects[0]
        obj_id = first_obj["id"]

        response = requests.get(f"{base_url}/api/objects/{obj_id}")
        assert response.status_code == 200

        obj = response.json()
        assert obj["id"] == obj_id
        assert obj["name"] == first_obj["name"]
        print(f"Retrieved object by ID: {obj['name']}")

    def test_get_nonexistent_object(self, base_url):
        """Test GET /api/objects/{id} returns 404 for non-existent ID"""
        response = requests.get(f"{base_url}/api/objects/nonexistent-id-12345")
        assert response.status_code == 404
        print("404 returned for non-existent object as expected")

    def test_create_object(self, base_url):
        """Test POST /api/objects creates new object"""
        new_object = {
            "name": "TEST_Asteroid_Alpha",
            "type": "asteroid",
            "description": "Test asteroid for API testing",
            "customFields": {
                "moduleName": "Test Module",
                "apiType": "REST",
                "status": "active"
            }
        }

        response = requests.post(f"{base_url}/api/objects", json=new_object)
        assert response.status_code == 200

        created = response.json()
        assert created["name"] == new_object["name"]
        assert created["type"] == new_object["type"]
        assert "id" in created
        assert "version" in created
        print(f"Created object: {created['name']} with ID: {created['id']}")

        return created["id"]

    def test_create_same_name_updates_existing(self, base_url):
        """Test POST /api/objects with an existing name updates that object"""
        new_object = {
            "name": "TEST_Same_Name",
            "type": "asteroid",
            "description": "First version"
        }
        first = requests.post(f"{base_url}/api/objects", json=new_object).json()

        response = requests.post(f"{base_url}/api/objects", json={**new_object, "description": "Second version"})
        assert response.status_code == 200

        second = response.json()
        assert second["id"] == first["id"], "Same name must update, not create another object"
        assert second["version"] == first["version"] + 1
        assert second["description"] == "Second version"
        datetime.fromisoformat(second["lastModified"].replace("Z", "+00:00"))  # raises if not a valid datetime

    def test_update_object(self, base_url):
        """Test PUT /api/objects/{id} updates object"""
        # Create a test object first
        new_object = {
            "name": "TEST_Update_Planet",
            "type": "planet",
            "description": "Test planet for update testing"
        }
        create_response = requests.post(f"{base_url}/api/objects", json=new_object)
        created = create_response.json()
        obj_id = created["id"]

        # Update the object
        update_data = {
            "description": "Updated description for testing",
            "customFields": {
                "moduleName": "Updated Module",
                "status": "maintenance"
            }
        }

        response = requests.put(f"{base_url}/api/objects/{obj_id}", json=update_data)
        assert response.status_code == 200

        updated = response.json()
        assert updated["description"] == update_data["description"]
        assert updated["customFields"]["moduleName"] == "Updated Module"
        assert updated["version"] > 1, "Version should increment after update"
        print(f"Updated object: {updated['name']}, version: {updated['version']}")

        # Verify persistence with GET
        get_response = requests.get(f"{base_url}/api/objects/{obj_id}")
        fetched = get_response.json()
        assert fetched["description"] == update_data["description"]

    def test_put_with_editor_form_keeps_unsent_metadata(self, base_url):
        """PUT no formato do editor (sem extra) não apaga metadados que não foram enviados"""
        created = requests.post(f"{base_url}/api/objects", json={
            "name": "TEST_Metadados", "type": "planet", "description": "antes",
            "customFields": {"moduleName": "Modulo", "endpoints": ["/a"], "apiType": "REST",
                             "status": "active", "extra": {"dono": "B4"}},
        }).json()
        form = {"name": "TEST_Metadados", "description": "depois", "imageUrl": "",
                "customFields": {"moduleName": "Modulo", "endpoints": ["/a"], "apiType": "REST", "status": "active"}}

        assert requests.put(f"{base_url}/api/objects/{created['id']}", json=form).status_code == 200

        fetched = requests.get(f"{base_url}/api/objects/{created['id']}").json()
        assert fetched["description"] == "depois"
        assert fetched["customFields"]["extra"] == {"dono": "B4"}

    def test_put_can_still_clear_metadata_explicitly(self, base_url):
        """Remoção explícita continua possível: enviar lista e dicionário vazios"""
        created = requests.post(f"{base_url}/api/objects", json={
            "name": "TEST_Remocao", "type": "planet",
            "customFields": {"moduleName": "Modulo", "endpoints": ["/a"], "extra": {"dono": "B4"}},
        }).json()

        requests.put(f"{base_url}/api/objects/{created['id']}", json={"customFields": {"endpoints": [], "extra": {}}})

        fields = requests.get(f"{base_url}/api/objects/{created['id']}").json()["customFields"]
        assert fields["endpoints"] == []
        assert fields["extra"] == {}
        assert fields["moduleName"] == "Modulo"

    def test_put_with_null_clears_only_that_metadata_field(self, base_url):
        """Nulo explícito num metadado limpa só esse campo"""
        created = requests.post(f"{base_url}/api/objects", json={
            "name": "TEST_Nulo", "type": "planet",
            "customFields": {"moduleName": "Modulo", "apiType": "REST", "endpoints": ["/a"]},
        }).json()

        requests.put(f"{base_url}/api/objects/{created['id']}", json={"customFields": {"moduleName": None}})

        fields = requests.get(f"{base_url}/api/objects/{created['id']}").json()["customFields"]
        assert fields["moduleName"] is None
        assert fields["apiType"] == "REST"
        assert fields["endpoints"] == ["/a"]

    def test_patch_changes_only_the_metadata_field_sent(self, base_url):
        """PATCH é a atualização parcial que a ficha usa: só o subcampo enviado muda"""
        earth = next(o for o in requests.get(f"{base_url}/api/objects").json() if o["name"] == "Earth")

        response = requests.patch(f"{base_url}/api/objects/{earth['id']}", json={"customFields": {"moduleName": "Modulo novo"}})

        assert response.status_code == 200
        assert response.json()["customFields"] == {**earth["customFields"], "moduleName": "Modulo novo"}

    def test_post_same_name_keeps_unsent_metadata(self, base_url):
        """POST com nome existente só altera o que foi enviado"""
        requests.post(f"{base_url}/api/objects", json={
            "name": "TEST_Post_Metadados", "type": "planet", "description": "original",
            "customFields": {"moduleName": "Modulo", "extra": {"dono": "B4"}},
        })

        updated = requests.post(f"{base_url}/api/objects", json={
            "name": "TEST_Post_Metadados", "type": "planet", "customFields": {"status": "maintenance"},
        }).json()

        assert updated["description"] == "original"
        assert updated["customFields"]["moduleName"] == "Modulo"
        assert updated["customFields"]["extra"] == {"dono": "B4"}
        assert updated["customFields"]["status"] == "maintenance"

    def test_rename_keeps_original_name_as_scene_key(self, base_url):
        """Renomear guarda o nome original em sceneKey, que a cena usa para achar o registro"""
        earth = next(o for o in requests.get(f"{base_url}/api/objects").json() if o["name"] == "Earth")

        requests.put(f"{base_url}/api/objects/{earth['id']}", json={"name": "Terra"})
        renamed = requests.put(f"{base_url}/api/objects/{earth['id']}", json={"name": "Terra 2", "sceneKey": "Mars"}).json()

        assert renamed["name"] == "Terra 2"
        assert renamed.get("sceneKey") == "Earth"
        assert requests.get(f"{base_url}/api/objects/{earth['id']}").json().get("sceneKey") == "Earth"

    def test_seeded_objects_carry_their_scene_key(self, base_url):
        """A carga inicial já grava em cada corpo a chave pela qual a cena o acha"""
        objects = requests.get(f"{base_url}/api/objects").json()

        assert all(obj["sceneKey"] == obj["name"] for obj in objects)

    def test_legacy_record_sharing_a_body_name_does_not_take_its_scene_key(self, server):
        """Dois registros antigos com o nome do mesmo corpo: renomear um deles não grava a chave, que é disputada"""
        async def rename():
            await server["db"].objects.insert_many([
                {"id": "terra", "name": "Mars", "type": "planet"},
                {"id": "marte", "name": "Mars", "type": "planet"},
            ])
            return await server["update_object"]("terra", server["SceneObjectUpdate"](name="Terra"))

        assert asyncio.run(rename()).get("sceneKey") is None

    def test_legacy_record_restored_to_a_body_name_does_not_take_the_key_of_its_old_name(self, server):
        """Registro antigo da Terra chamado Mars, sozinho com esse nome: ao voltar para Earth não vira o registro de Marte"""
        async def restore_name():
            await server["db"].objects.insert_many([
                {"id": "terra", "name": "Mars", "type": "planet"},
                {"id": "marte", "name": "Ares", "type": "planet"},
            ])
            return await server["update_object"]("terra", server["SceneObjectUpdate"](name="Earth"))

        assert asyncio.run(restore_name()).get("sceneKey") is None

    def test_legacy_record_renamed_to_the_name_of_an_existing_body_keeps_its_own_key(self, server):
        """Terra antiga renomeada para Mars, com o Marte de verdade no banco: a Terra guarda a chave Earth e não responde por Marte"""
        async def renames():
            await server["db"].objects.insert_many([
                {"id": "terra", "name": "Earth", "type": "planet"},
                {"id": "marte", "name": "Mars", "type": "planet"},
            ])
            update = server["SceneObjectUpdate"]
            earth = await server["update_object"]("terra", update(name="Mars"))
            mars = await server["update_object"]("marte", update(name="Ares"))
            return earth.get("sceneKey"), mars.get("sceneKey")

        assert asyncio.run(renames()) == ("Earth", "Mars")

    def test_legacy_custom_name_is_not_a_scene_key_but_the_restored_name_is(self, server):
        """Nome inventado antes de existir sceneKey não vira chave; o nome da cena, recuperado, vira na renomeação seguinte"""
        async def renames():
            await server["db"].objects.insert_one({"id": "terra", "name": "Planeta azul", "type": "planet"})
            update = server["SceneObjectUpdate"]
            restored = await server["update_object"]("terra", update(name="Earth"))
            renamed = await server["update_object"]("terra", update(name="Terra"))
            return restored.get("sceneKey"), renamed.get("sceneKey")

        assert asyncio.run(renames()) == (None, "Earth")

    @pytest.mark.parametrize("body", ["Pluto", "Lua", "Jason-2", "Parker Solar Probe"])
    def test_legacy_record_of_a_clickable_body_outside_the_seed_keeps_its_scene_key_on_rename(self, server, body):
        """Corpo clicável na cena que a carga inicial não cria, com registro de antes do sceneKey: guarda a chave ao ser renomeado"""
        async def rename():
            await server["db"].objects.insert_one({"id": "corpo", "name": body, "type": "planet"})
            return await server["update_object"]("corpo", server["SceneObjectUpdate"](name=f"{body} (B4)"))

        assert asyncio.run(rename()).get("sceneKey") == body

    def test_body_created_by_the_api_keeps_its_scene_key_when_renamed_to_a_vacant_catalog_name(self, base_url):
        """Plutão criado pela API com o Marte apagado: renomeado para Mars, continua respondendo pelo Plutão e não pelo Marte"""
        mars = next(o for o in requests.get(f"{base_url}/api/objects").json() if o["name"] == "Mars")
        requests.delete(f"{base_url}/api/objects/{mars['id']}")
        pluto = requests.post(f"{base_url}/api/objects", json={"name": "Pluto", "type": "planet"}).json()

        renamed = requests.put(f"{base_url}/api/objects/{pluto['id']}", json={"name": "Mars"}).json()

        assert renamed.get("sceneKey") == "Pluto"

    def test_body_created_with_the_name_of_a_key_already_held_does_not_take_the_key(self, base_url):
        """A Terra da carga, renomeada para Terra, guarda a chave Earth: um registro novo chamado Earth não a duplica"""
        earth = next(o for o in requests.get(f"{base_url}/api/objects").json() if o["name"] == "Earth")
        requests.put(f"{base_url}/api/objects/{earth['id']}", json={"name": "Terra"})

        created = requests.post(f"{base_url}/api/objects", json={"name": "Earth", "type": "planet"}).json()

        assert created.get("sceneKey") is None

    def test_legacy_moon_translated_to_lua_keeps_the_moon_key(self, server):
        """Lua é clicável na cena (a lua da Terra), mas traduzir Moon para Lua não é voltar a um nome: fica a chave Moon"""
        async def translate():
            await server["db"].objects.insert_one({"id": "moon", "name": "Moon", "type": "satellite"})
            return await server["update_object"]("moon", server["SceneObjectUpdate"](name="Lua"))

        assert asyncio.run(translate()).get("sceneKey") == "Moon"

    def test_delete_object(self, base_url):
        """Test DELETE /api/objects/{id} deletes object"""
        # Create a test object first
        new_object = {
            "name": "TEST_Delete_Asteroid",
            "type": "asteroid",
            "description": "Test asteroid for deletion"
        }
        create_response = requests.post(f"{base_url}/api/objects", json=new_object)
        created = create_response.json()
        obj_id = created["id"]

        # Delete the object
        response = requests.delete(f"{base_url}/api/objects/{obj_id}")
        assert response.status_code == 200

        # Verify it's deleted
        get_response = requests.get(f"{base_url}/api/objects/{obj_id}")
        assert get_response.status_code == 404
        print(f"Deleted object successfully: {obj_id}")


class TestSceneAPI:
    """Scene manifest endpoint tests"""

    def test_get_scene(self, base_url):
        """Test GET /api/scene returns scene manifest"""
        response = requests.get(f"{base_url}/api/scene")
        assert response.status_code == 200

        scene = response.json()
        assert "id" in scene
        assert "name" in scene
        assert "manifestJson" in scene
        assert "cameraPresets" in scene
        assert "timeSettings" in scene

        # Verify camera presets structure
        presets = scene["cameraPresets"]
        assert isinstance(presets, list)
        if len(presets) > 0:
            assert "name" in presets[0]
            assert "position" in presets[0]

        print(f"Scene manifest: {scene['name']}, presets: {len(presets)}")

    def test_save_scene(self, base_url):
        """Test POST /api/scene saves scene manifest"""
        scene_data = {
            "name": "B4 Solar System - Test",
            "manifestJson": {
                "sunPosition": [0, 0, 0],
                "cameraPosition": [0, 60, 120],
                "ambientLight": 0.15
            },
            "cameraPresets": [
                {"name": "Test Preset", "position": [0, 100, 100], "target": [0, 0, 0]}
            ],
            "timeSettings": {"speed": 2.0, "paused": False},
            "version": "1.0.0"
        }

        response = requests.post(f"{base_url}/api/scene", json=scene_data)
        assert response.status_code == 200

        saved = response.json()
        assert saved["name"] == scene_data["name"]
        assert saved["timeSettings"]["speed"] == 2.0
        print("Scene manifest saved successfully")

    def test_get_scene_twice_returns_stored_scene(self, base_url):
        """Test GET /api/scene twice returns the same stored scene"""
        first = requests.get(f"{base_url}/api/scene").json()

        response = requests.get(f"{base_url}/api/scene")
        assert response.status_code == 200

        second = response.json()
        assert second["id"] == first["id"]
        datetime.fromisoformat(second["exportedAt"].replace("Z", "+00:00"))  # raises if not a valid datetime


class TestTexturesAPI:
    """Texture serving endpoint tests"""

    def test_serves_file_from_backend_textures(self, base_url):
        root = Path(__file__).resolve().parents[2]
        image = (root / "frontend" / "public" / "logo-b4-branco.png").read_bytes()
        with TemporaryDirectory(dir=root / "backend" / "textures") as folder:
            sample = Path(folder) / "sample.png"
            sample.write_bytes(image)
            response = requests.get(f"{base_url}/api/textures/{sample.parent.name}/{sample.name}")
            assert response.status_code == 200
            assert response.headers["content-type"] == "image/png"
            assert response.content == image

    @pytest.mark.usefixtures("backend_textures")
    def test_sun_texture_served(self, base_url):
        """Test /api/textures/2k_sun.jpg serves texture"""
        response = requests.get(f"{base_url}/api/textures/2k_sun.jpg")
        assert response.status_code == 200
        assert response.headers.get("content-type", "").startswith("image/")
        assert len(response.content) > 0
        print(f"Sun texture served: {len(response.content)} bytes")

    @pytest.mark.usefixtures("backend_textures")
    def test_earth_texture_served(self, base_url):
        """Test /api/textures/2k_earth_daymap.jpg serves texture"""
        response = requests.get(f"{base_url}/api/textures/2k_earth_daymap.jpg")
        assert response.status_code == 200
        assert response.headers.get("content-type", "").startswith("image/")
        print(f"Earth texture served: {len(response.content)} bytes")

    @pytest.mark.usefixtures("backend_textures")
    def test_saturn_ring_texture_served(self, base_url):
        """Test /api/textures/2k_saturn_ring_alpha.png serves texture"""
        response = requests.get(f"{base_url}/api/textures/2k_saturn_ring_alpha.png")
        assert response.status_code == 200
        print(f"Saturn ring texture served: {len(response.content)} bytes")

    @pytest.mark.usefixtures("backend_textures")
    def test_all_planet_textures_accessible(self, base_url):
        """Test all planet textures are accessible"""
        textures = [
            "2k_sun.jpg", "2k_mercury.jpg", "2k_venus_surface.jpg",
            "2k_earth_daymap.jpg", "2k_earth_clouds.jpg", "2k_mars.jpg",
            "2k_jupiter.jpg", "2k_saturn.jpg", "2k_saturn_ring_alpha.png",
            "2k_uranus.jpg", "2k_neptune.jpg"
        ]

        for tex in textures:
            response = requests.get(f"{base_url}/api/textures/{tex}")
            assert response.status_code == 200, f"Texture {tex} not accessible"

        print(f"All {len(textures)} textures accessible")

    def test_nonexistent_texture_returns_404(self, base_url):
        """Test non-existent texture returns 404"""
        response = requests.get(f"{base_url}/api/textures/nonexistent.jpg")
        assert response.status_code == 404
        print("404 returned for non-existent texture as expected")


class TestObjectsDataStructure:
    """Verify data structure of objects for frontend compatibility"""

    def test_sun_object_structure(self, base_url):
        """Test Sun object has correct structure"""
        response = requests.get(f"{base_url}/api/objects")
        objects = response.json()

        sun = next((obj for obj in objects if obj["name"] == "Sun"), None)
        assert sun is not None, "Sun object must exist"

        assert sun["type"] == "sun"
        assert "customFields" in sun
        assert "position" in sun
        print(f"Sun object verified: type={sun['type']}")

    def test_planets_have_orbit_params(self, base_url):
        """Test planet objects have orbit parameters"""
        response = requests.get(f"{base_url}/api/objects")
        objects = response.json()

        planets = [obj for obj in objects if obj["type"] == "planet"]
        assert len(planets) >= 8, "Should have 8 planets"

        for planet in planets:
            # All planets should have orbit radius
            assert "orbitRadius" in planet, f"{planet['name']} missing orbitRadius"

        print(f"Verified orbit params for {len(planets)} planets")

    def test_satellites_exist_with_real_moon_names(self, base_url):
        """Test satellite objects exist with real moon names in correct order"""
        response = requests.get(f"{base_url}/api/objects")
        objects = response.json()

        satellites = [obj for obj in objects if obj["type"] == "satellite"]
        assert len(satellites) == 9, f"Should have exactly 9 satellites, got {len(satellites)}"

        # Expected satellite order: Phobos, Deimos, Europa, Ganymede, Callisto, Titan, Enceladus, Moon (last moon), Aurora 7 (LAST)
        expected_names = ["Phobos", "Deimos", "Europa", "Ganymede", "Callisto", "Titan", "Enceladus", "Moon"]
        expected_modules = ["Auth API", "Payment Gateway", "Notification Service", "Search Engine",
                           "Cache Layer", "Message Queue", "Log Aggregator", "Config Server", "Nave B4 ERD-FX"]

        satellite_names = [sat["name"] for sat in satellites]

        # Verify all expected moons exist
        for name in expected_names:
            assert name in satellite_names, f"Real moon '{name}' missing from satellites"

        # Verify Moon is the last moon and Aurora 7 (B4 ship, in the seed since 9a83a2b) is last in the list
        assert satellites[-2]["name"] == "Moon", f"Moon must be the LAST moon, but got {satellites[-2]['name']}"
        assert satellites[-1]["name"] == "Aurora 7", f"Aurora 7 must be LAST, but got {satellites[-1]['name']}"
        assert satellites[-1]["customFields"]["moduleName"] == "Nave B4 ERD-FX"

        # Verify each satellite has correct module name
        for sat in satellites:
            assert "customFields" in sat
            assert sat["customFields"].get("moduleName") is not None
            # Verify the module name is one of the expected ones
            assert sat["customFields"]["moduleName"] in expected_modules, \
                f"Unexpected module name: {sat['customFields']['moduleName']}"

        print(f"Found {len(satellites)} satellites with real moon names: {satellite_names}")

    def test_seed_keeps_catalog_order_when_unordered_inserts_are_reordered(self, server, monkeypatch):
        """O MongoDB pode trocar a ordem de um insert_many não ordenado; a ordem do catálogo não pode depender disso"""
        from mongomock_motor import AsyncMongoMockCollection
        original = AsyncMongoMockCollection.insert_many

        async def reordered(self, documents, ordered=True, **kwargs):
            return await original(self, documents if ordered else documents[::-1], ordered=ordered, **kwargs)

        monkeypatch.setattr(AsyncMongoMockCollection, "insert_many", reordered)

        satellites = [obj["name"] for obj in asyncio.run(server["get_objects"]()) if obj["type"] == "satellite"]

        assert satellites[-2:] == ["Moon", "Aurora 7"]


@pytest.fixture
def yielding_db(monkeypatch):
    """Cada operação do banco em memória cede a vez ao loop, como faria um driver de rede."""
    from mongomock_motor import AsyncCursor, AsyncMongoMockCollection

    def yield_first(cls, name):
        original = getattr(cls, name)

        async def wrapper(self, *args, **kwargs):
            await asyncio.sleep(0)
            return await original(self, *args, **kwargs)

        monkeypatch.setattr(cls, name, wrapper)

    for name in ("find_one", "insert_one", "insert_many", "update_one"):
        yield_first(AsyncMongoMockCollection, name)
    yield_first(AsyncCursor, "to_list")


class TestFirstLoadConcurrency:
    """Duas primeiras leituras simultâneas não podem duplicar o catálogo nem a cena"""

    def test_concurrent_first_object_reads_seed_once(self, server, yielding_db):
        async def two_reads():
            return await asyncio.gather(server["get_objects"](), server["get_objects"]())

        first, second = asyncio.run(two_reads())

        assert asyncio.run(server["db"].objects.count_documents({})) == 18
        assert len({obj["name"] for obj in first}) == len(first) == 18
        assert sorted(obj["id"] for obj in first) == sorted(obj["id"] for obj in second)

    def test_read_during_an_unfinished_seed_returns_the_full_catalog(self, server, yielding_db):
        """Quem lê com a carga inicial de outra requisição ainda em curso recebe o catálogo inteiro"""
        async def read_while_seeding():
            first = asyncio.create_task(server["get_objects"]())
            while await server["db"].objects.count_documents({}) < 1:
                await asyncio.sleep(0)
            second = await server["get_objects"]()
            return await first, second

        first, second = asyncio.run(read_while_seeding())

        assert len(second) == 18
        assert [obj["name"] for obj in second] == [obj["name"] for obj in first]

    def test_read_that_listed_a_partial_catalog_just_before_the_seed_finished_returns_it_whole(self, server, yielding_db, monkeypatch):
        """A lista veio pela metade e a carga da outra requisição terminou logo depois: a resposta ainda é o catálogo inteiro"""
        from mongomock_motor import AsyncCursor
        original = AsyncCursor.to_list
        tasks = {}

        async def list_then_let_the_seed_finish(self, *args, **kwargs):
            result = await original(self, *args, **kwargs)
            if asyncio.current_task() is tasks.get("second"):
                await tasks["first"]
            return result

        monkeypatch.setattr(AsyncCursor, "to_list", list_then_let_the_seed_finish)

        async def read_while_seeding():
            tasks["first"] = asyncio.create_task(server["get_objects"]())
            while await server["db"].objects.count_documents({}) < 1:
                await asyncio.sleep(0)
            tasks["second"] = asyncio.create_task(server["get_objects"]())
            return await tasks["second"]

        assert len(asyncio.run(read_while_seeding())) == 18

    def test_interrupted_seed_is_finished_by_the_next_read(self, server, monkeypatch):
        """Carga inicial que parou no meio é terminada pela leitura seguinte, na ordem do catálogo"""
        from mongomock_motor import AsyncMongoMockCollection
        original = AsyncMongoMockCollection.insert_one
        calls = []

        async def dies_on_third_insert(self, *args, **kwargs):
            calls.append(1)
            if len(calls) == 3:
                raise RuntimeError("processo encerrado no meio da carga")
            return await original(self, *args, **kwargs)

        monkeypatch.setattr(AsyncMongoMockCollection, "insert_one", dies_on_third_insert)
        with pytest.raises(RuntimeError):
            asyncio.run(server["get_objects"]())

        names = [obj["name"] for obj in asyncio.run(server["get_objects"]())]

        assert len(names) == 18
        assert names[-2:] == ["Moon", "Aurora 7"]

    def test_deleted_seed_object_is_not_recreated(self, base_url):
        """Depois da carga completa, um objeto do catálogo excluído de propósito não volta (nem o primeiro)"""
        sun = next(o for o in requests.get(f"{base_url}/api/objects").json() if o["name"] == "Sun")
        requests.delete(f"{base_url}/api/objects/{sun['id']}")

        names = [o["name"] for o in requests.get(f"{base_url}/api/objects").json()]

        assert len(names) == 17 and "Sun" not in names

    def test_concurrent_first_scene_reads_create_one_scene(self, server, yielding_db):
        async def two_reads():
            return await asyncio.gather(server["get_scene"](), server["get_scene"]())

        scenes = asyncio.run(two_reads())

        assert asyncio.run(server["db"].scene.count_documents({})) == 1
        assert len({server["SceneManifest"].model_validate(scene).id for scene in scenes}) == 1

    def test_scene_saved_during_first_read_stays_single(self, server, yielding_db):
        manifest = server["SceneManifest"](name="Cena do usuario")

        async def read_and_save():
            return await asyncio.gather(server["get_scene"](), server["save_scene"](manifest))

        asyncio.run(read_and_save())

        assert asyncio.run(server["db"].scene.count_documents({})) == 1
        assert asyncio.run(server["db"].scene.find_one({}))["name"] == "Cena do usuario"


class TestConcurrentEdits:
    """Duas edições simultâneas do mesmo objeto não podem apagar uma à outra"""

    def test_concurrent_edits_of_different_metadata_keep_both(self, server, yielding_db):
        async def two_edits():
            created = await server["create_or_update_object"](server["SceneObjectCreate"](
                name="TEST_Concorrente", type="planet", customFields={"endpoints": ["/a"], "status": "active"}))
            update = server["SceneObjectUpdate"]
            await asyncio.gather(
                server["update_object"](created.id, update(customFields={"endpoints": ["/a", "/b"]})),
                server["update_object"](created.id, update(customFields={"status": "maintenance"})),
            )
            return await server["db"].objects.find_one({"id": created.id}, {"_id": 0})

        saved = asyncio.run(two_edits())

        assert saved["customFields"]["endpoints"] == ["/a", "/b"]
        assert saved["customFields"]["status"] == "maintenance"
        assert saved["version"] == 3

    def test_concurrent_first_edits_of_object_without_metadata_keep_both(self, server, yielding_db):
        async def two_edits():
            created = await server["create_or_update_object"](server["SceneObjectCreate"](
                name="TEST_SemMetadados", type="planet"))
            update = server["SceneObjectUpdate"]
            await asyncio.gather(
                server["update_object"](created.id, update(customFields={"moduleName": "Modulo A"})),
                server["update_object"](created.id, update(customFields={"status": "maintenance"})),
            )
            return await server["db"].objects.find_one({"id": created.id}, {"_id": 0})

        saved = asyncio.run(two_edits())

        assert saved["customFields"]["moduleName"] == "Modulo A"
        assert saved["customFields"]["status"] == "maintenance"


class TestStatusAPI:
    """Status tracking endpoint tests"""

    def test_create_status_check(self, base_url):
        """Test POST /api/status creates status check"""
        status_data = {"client_name": "TEST_client"}
        response = requests.post(f"{base_url}/api/status", json=status_data)
        assert response.status_code == 200

        created = response.json()
        assert "id" in created
        assert created["client_name"] == "TEST_client"
        assert "timestamp" in created
        print("Status check created successfully")

    def test_get_status_checks(self, base_url):
        """Test GET /api/status returns status checks"""
        response = requests.get(f"{base_url}/api/status")
        assert response.status_code == 200

        checks = response.json()
        assert isinstance(checks, list)
        print(f"Retrieved {len(checks)} status checks")


if __name__ == "__main__":
    raise SystemExit(pytest.main([__file__, "-v", "--tb=short", *sys.argv[1:]]))
