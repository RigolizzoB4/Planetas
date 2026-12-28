// Só enquanto a luz é afinada: valores trocados sem montar o site de novo (window.__ajuste.luz)
export const afinar = (qual, valor) => (process.env.REACT_APP_AJUSTE && typeof window !== 'undefined' ? window.__ajuste?.luz?.[qual] ?? valor : valor);
