/* StrideLab local data layer.
   Loads GitHub data.json once, then uses this browser's Local Storage. */
(() => {
  const KEY = "stridelab-data-v1";
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input && input.url) || "";
    if (/\/?data\.json(?:[?#].*)?$/.test(url)) {
      const saved = localStorage.getItem(KEY);
      if (saved) {
        return new Response(saved, {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8" }
        });
      }
      const response = await originalFetch(input, init);
      if (response.ok) {
        try {
          const data = await response.clone().json();
          localStorage.setItem(KEY, JSON.stringify(data));
        } catch (e) {
          console.warn("StrideLab: could not cache data.json", e);
        }
      }
      return response;
    }
    return originalFetch(input, init);
  };

  window.StrideLabStorage = {
    key: KEY,
    read() {
      const raw = localStorage.getItem(KEY);
      return raw ? JSON.parse(raw) : null;
    },
    write(data) {
      localStorage.setItem(KEY, JSON.stringify(data));
    },
    clear() {
      localStorage.removeItem(KEY);
    }
  };
})();
