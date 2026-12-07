(function (global) {
  const KEYS = {
    LANG: "fieldfare_lang",
    SESSION: "fieldfare_account_session",
    FILTERS: "fieldfare_filters",
    THEME: "fieldfare_theme",
  };
  localStorage.removeItem("fieldfare_demo_role");

  const API = "/api";
  const IMAGES = {
    hero: "assets/img/hero.jpg",
    farmer: "assets/img/farmer-mascot.png",
    buyer: "assets/img/buyer-mascot.png",
    tomatoes: "assets/img/tomatoes.jpg",
    tomatoes2: "assets/img/market.jpg",
    spinach: "assets/img/spinach.jpg",
    potatoes: "assets/img/potatoes.jpg",
    onions: "assets/img/onions.jpg",
    beans: "assets/img/beans.jpg",
    mango: "assets/img/mango.jpg",
    ragi: "assets/img/ragi.jpg",
    dal: "assets/img/dal.jpg",
    cabbage: "assets/img/cabbage.jpg",
    banana: "assets/img/banana.jpg",
    chilli: "assets/img/chilli.jpg",
  };

  let db = null;
  let marketplaceCrops = null;
  let marketplaceRequest = 0;
  let cartState = null;
  let cartOwner = null;
  let customerOrders = [];
  let farmerOrders = [];
  let lastCheckout = null;

  async function request(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const session = Store.getSession();
    if (!(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
    if (session && session.token) headers.Authorization = `Bearer ${session.token}`;
    const response = await fetch(`${API}${path}`, {
      ...options,
      headers,
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 401 && session && session.role === "admin" && path !== "/admin/login") {
        localStorage.removeItem(KEYS.SESSION);
        if (location.hash.startsWith("#/admin")) location.hash = "#/login/admin";
      }
      const error = new Error(result.error || "The server could not complete that request.");
      error.status = response.status;
      throw error;
    }
    return result;
  }

  async function refresh() {
    db = await request("/bootstrap");
    const savedSession = Store.getSession();
    const savedUser = savedSession && db.users.find((user) => user.id === savedSession.userId);
    if (savedSession && savedSession.role === "admin" && savedSession.token) {
      try { await request("/admin/session"); }
      catch (_) { localStorage.removeItem(KEYS.SESSION); }
    } else if (savedSession && (!savedUser || savedUser.demoAccount)) {
      localStorage.removeItem(KEYS.SESSION);
    }
    db.images = IMAGES;
    marketplaceCrops = null;
    marketplaceRequest += 1;
    if (savedSession && savedSession.role === "consumer" && savedUser) await Store.loadCart(savedSession.userId);
    else { cartState = null; cartOwner = null; }
    return db;
  }

  function rows() {
      return db || { users: [], crops: [], placeholders: [], marketInfo: { region: "Bengaluru Rural", radiusKm: 10, notice: "" }, stats: {} };
  }

  function uid(prefix) {
    const value = global.crypto && global.crypto.randomUUID
      ? global.crypto.randomUUID()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    return `${prefix}_${value}`;
  }

  async function uploadDataUrl(imageData) {
    if (!imageData || !imageData.startsWith("data:")) return imageData;
    const [header, encoded] = imageData.split(",");
    const mime = (header.match(/data:([^;]+)/) || [])[1] || "image/jpeg";
    const bytes = Uint8Array.from(atob(encoded), (char) => char.charCodeAt(0));
    const form = new FormData();
    form.append("image", new Blob([bytes], { type: mime }), `crop.${mime.split("/")[1] || "jpg"}`);
    return (await request("/uploads", { method: "POST", body: form })).imageUrl;
  }

  const Store = {
    KEYS,
    IMAGES,
    uid,
    init: refresh,
    refresh,
    isReady: () => Boolean(db),
    getDb: rows,
    async searchCrops(filters = {}) {
      const requestId = ++marketplaceRequest;
      const query = new URLSearchParams();
      if (filters.q) query.set("q", filters.q);
      if (filters.category && filters.category !== "all") query.set("category", filters.category);
      if (filters.location && filters.location !== "all") query.set("location", filters.location);
      if (filters.priceMax != null) query.set("maxPrice", filters.priceMax);
      if (filters.priceMin) query.set("minPrice", filters.priceMin);
      if (filters.distance && filters.distance < 50) query.set("distance", filters.distance);
      if (filters.availableOnly) query.set("availableOnly", "1");
      if (filters.sort) query.set("sort", filters.sort);
      const result = await request(`/crops?${query.toString()}`);
      if (requestId === marketplaceRequest) marketplaceCrops = result.crops;
      return result.crops;
    },
    getLang: () => localStorage.getItem(KEYS.LANG),
    setLang: (lang) => localStorage.setItem(KEYS.LANG, lang),
    getTheme: () => localStorage.getItem(KEYS.THEME) || "light",
    setTheme: (theme) => localStorage.setItem(KEYS.THEME, theme),
    getSession() {
      const raw = localStorage.getItem(KEYS.SESSION);
      if (!raw) return null;
      try { return JSON.parse(raw); } catch (_) { return null; }
    },
    setSession(session) {
      const current = Store.getSession();
      if (!session || !current || session.userId !== current.userId || session.role !== current.role) {
        cartState = null;
        cartOwner = null;
        customerOrders = [];
        farmerOrders = [];
      }
      if (!session) localStorage.removeItem(KEYS.SESSION);
      else localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
    },
    async loadCart(customerId) {
      const result = await request(`/orders/cart/${encodeURIComponent(customerId)}`);
      cartState = result.cart;
      cartOwner = customerId;
      return cartState;
    },
    getCart: () => cartState || { cartId: null, items: [], subtotal: 0 },
    hasCartFor: (customerId) => cartOwner === customerId && cartState !== null,
    async addCartItem(customerId, cropId, quantity) {
      const result = await request(`/orders/cart/${encodeURIComponent(customerId)}/items`, {
        method: "POST", body: JSON.stringify({ cropId, quantity }),
      });
      cartState = result.cart;
      cartOwner = customerId;
      return cartState;
    },
    async updateCartItem(customerId, cropId, quantity) {
      const result = await request(`/orders/cart/${encodeURIComponent(customerId)}/items/${encodeURIComponent(cropId)}`, {
        method: "PUT", body: JSON.stringify({ quantity }),
      });
      cartState = result.cart;
      return cartState;
    },
    async removeCartItem(customerId, cropId) {
      const result = await request(`/orders/cart/${encodeURIComponent(customerId)}/items/${encodeURIComponent(cropId)}`, { method: "DELETE" });
      cartState = result.cart;
      return cartState;
    },
    async placeOrder(details) {
      const result = await request("/orders/checkout", { method: "POST", body: JSON.stringify(details) });
      cartState = { cartId: cartState && cartState.cartId, items: [], subtotal: 0 };
      lastCheckout = result;
      return result;
    },
    async loadCheckout(customerId, checkoutId) {
      const result = await request(`/orders/customer/${encodeURIComponent(customerId)}/checkout/${encodeURIComponent(checkoutId)}`);
      lastCheckout = { checkoutId, orders: result.orders };
      return lastCheckout;
    },
    getLastCheckout: () => lastCheckout,
    async loadCustomerOrders(customerId) {
      const result = await request(`/orders/customer/${encodeURIComponent(customerId)}`);
      customerOrders = result.orders;
      return customerOrders;
    },
    getCustomerOrders: () => customerOrders,
    async cancelOrder(orderId, customerId) {
      const result = await request(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: "PUT", body: JSON.stringify({ customerId }) });
      customerOrders = customerOrders.map((order) => order.id === orderId ? result.order : order);
      await Store.loadCustomerOrders(customerId);
      return result.order;
    },
    async loadFarmerOrders(farmerId) {
      const result = await request(`/orders/farmer/${encodeURIComponent(farmerId)}`);
      farmerOrders = result.orders;
      return farmerOrders;
    },
    getFarmerOrders: () => farmerOrders,
    async updateOrderStatus(orderId, farmerId, status) {
      const result = await request(`/orders/${encodeURIComponent(orderId)}/status`, { method: "PUT", body: JSON.stringify({ farmerId, status }) });
      farmerOrders = farmerOrders.map((order) => order.id === orderId ? result.order : order);
      await Store.loadFarmerOrders(farmerId);
      return result.order;
    },
    async loginAdmin(userId, password) {
      const result = await request("/admin/login", {
        method: "POST",
        body: JSON.stringify({ userId, password }),
      });
      Store.setSession({ role: "admin", userId: result.admin.id, name: result.admin.name, token: result.token });
      return result.admin;
    },
    async logoutAdmin() {
      const session = Store.getSession();
      if (session && session.role === "admin" && session.token) {
        try { await request("/admin/session", { method: "DELETE" }); } catch (_) {}
      }
    },
    getFilters() {
      try {
        return JSON.parse(localStorage.getItem(KEYS.FILTERS)) || {
          q: "", category: "all", location: "all", distance: 50, priceMin: 0, priceMax: 200, availableOnly: false,
        };
      } catch (_) {
        return { q: "", category: "all", location: "all", distance: 50, priceMin: 0, priceMax: 200, availableOnly: false };
      }
    },
    setFilters(filters) { localStorage.setItem(KEYS.FILTERS, JSON.stringify(filters)); },
    getMarketInfo: () => rows().marketInfo,
    async setMarketInfo(info) {
      await request("/market-info", { method: "PUT", body: JSON.stringify(info) });
      await refresh();
      return rows().marketInfo;
    },
    suspiciousReason(crop) {
      if (!crop) return null;
      if (Number.isNaN(Number(crop.price)) || Number(crop.price) <= 0) return "invalid_price";
      if (Number.isNaN(Number(crop.quantity)) || Number(crop.quantity) < 0 || (crop.availability === "available" && Number(crop.quantity) <= 0)) return "invalid_quantity";
      if (!String(crop.cropName || "").trim() || !String(crop.location || "").trim() || !crop.category) return "missing_info";
      return null;
    },
    users: () => rows().users,
    crops: () => rows().crops.filter((crop) => crop.approvalStatus !== "removed"),
    allCrops: () => rows().crops,
    publicCrops() {
      if (marketplaceCrops) return marketplaceCrops;
      const users = rows().users;
      const realCrops = rows().crops.filter((crop) => {
        const farmer = users.find((user) => user.id === crop.farmerId);
        return crop.approvalStatus === "approved" && farmer && farmer.verificationStatus === "verified";
      });
      const placeholders = rows().placeholders || [];
      return [...realCrops, ...placeholders];
    },
    userById(id) {
      const user = rows().users.find((entry) => entry.id === id);
      if (user) return user;
      const current = Store.getSession();
      return id === "system_admin" && current && current.role === "admin"
        ? { id, name: current.name || "Administrator", role: "admin", phone: "", preferredLanguage: "en" }
        : null;
    },
    cropById: (id) => rows().crops.find((crop) => crop.id === id) || (rows().placeholders || []).find((crop) => crop.id === id),
    cropsByFarmer: (farmerId) => rows().crops.filter((crop) => crop.farmerId === farmerId && crop.approvalStatus !== "removed"),
    async upsertUser(user) {
      const exists = rows().users.some((entry) => entry.id === user.id);
      const route = exists ? `/users/${encodeURIComponent(user.id)}` : "/users";
      const result = await request(route, { method: exists ? "PUT" : "POST", body: JSON.stringify(user) });
      await refresh();
      return result.user;
    },
    async upsertCrop(crop) {
      const exists = rows().crops.some((entry) => entry.id === crop.id);
      const toSave = { ...crop, image: await uploadDataUrl(crop.image) };
      const route = exists ? `/crops/${encodeURIComponent(crop.id)}` : "/crops";
      const result = await request(route, { method: exists ? "PUT" : "POST", body: JSON.stringify(toSave) });
      await refresh();
      return result.crop;
    },
    async removeCrop(id) {
      await request(`/crops/${encodeURIComponent(id)}`, { method: "DELETE" });
      await refresh();
    },
    async reviewFarmer(id, approved) {
      await request(`/admin/farmers/${encodeURIComponent(id)}/${approved ? "approve" : "reject"}`, { method: "PUT" });
      await refresh();
    },
    async reviewCrop(id, approved) {
      await request(`/admin/crops/${encodeURIComponent(id)}/${approved ? "approve" : "reject"}`, { method: "PUT" });
      await refresh();
    },
    stats: () => rows().stats || {},
  };

  global.Store = Store;
})(window);
