const K = "hubDeviceToken";
export const getDevice = () => { try { return localStorage.getItem(K) || ""; } catch { return ""; } };
export const setDevice = (t: string) => { try { localStorage.setItem(K, t); } catch {} };
export const clearDevice = () => { try { localStorage.removeItem(K); } catch {} };
