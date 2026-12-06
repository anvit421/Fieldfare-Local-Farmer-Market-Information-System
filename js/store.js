(function (global) {
  const KEYS = {
    DB: "fieldfare_db",
    LANG: "fieldfare_lang",
    SESSION: "fieldfare_session",
    FILTERS: "fieldfare_filters",
    PENDING_AUTH: "fieldfare_pending_auth",
    THEME: "fieldfare_theme",
  };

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

  const SEEDED_IMAGES = {
    crop_tomatoes: IMAGES.tomatoes,
    crop_spinach: IMAGES.spinach,
    crop_potatoes: IMAGES.potatoes,
    crop_onions: IMAGES.onions,
    crop_beans: IMAGES.beans,
    crop_mango: IMAGES.mango,
    crop_banana: IMAGES.banana,
    crop_ragi: IMAGES.ragi,
    crop_toor: IMAGES.dal,
    crop_cabbage: IMAGES.cabbage,
    crop_chilli: IMAGES.chilli,
  };

  function now() {
    return new Date().toISOString();
  }

  function seed() {
    const farmers = [
      {
        id: "farmer_ramesh",
        name: "Ramesh Gowda",
        phone: "9876543210",
        role: "farmer",
        village: "Hesaraghatta",
        district: "Bengaluru Rural",
        state: "Karnataka",
        location: "Hesaraghatta, Bengaluru Rural",
        preferredLanguage: "kn",
        verificationStatus: "verified",
        fruitsFarmerId: "KA-FRUITS-8821",
        demo: true,
        createdAt: now(),
      },
      {
        id: "farmer_meena",
        name: "Meena Devi",
        phone: "9123456780",
        role: "farmer",
        village: "Hesaraghatta",
        district: "Bengaluru Rural",
        state: "Karnataka",
        location: "Hesaraghatta, Bengaluru Rural",
        preferredLanguage: "kn",
        verificationStatus: "pending",
        fruitsFarmerId: "",
        demo: true,
        createdAt: now(),
      },
      {
        id: "farmer_anita",
        name: "Anita Farms",
        phone: "9000011122",
        role: "farmer",
        village: "Nelamangala",
        district: "Bengaluru Rural",
        state: "Karnataka",
        location: "Nelamangala, Bengaluru Rural",
        preferredLanguage: "en",
        verificationStatus: "verified",
        fruitsFarmerId: "KA-FRUITS-4410",
        demo: true,
        createdAt: now(),
      },
      {
        id: "farmer_krishna",
        name: "Krishna Murthy",
        phone: "9845012345",
        role: "farmer",
        village: "Doddaballapur",
        district: "Bengaluru Rural",
        state: "Karnataka",
        location: "Doddaballapur, Bengaluru Rural",
        preferredLanguage: "kn",
        verificationStatus: "verified",
        fruitsFarmerId: "KA-FRUITS-2290",
        demo: true,
        createdAt: now(),
      },
      {
        id: "farmer_lakshmi",
        name: "Lakshmi N",
        phone: "9988776655",
        role: "farmer",
        village: "Devanahalli",
        district: "Bengaluru Rural",
        state: "Karnataka",
        location: "Devanahalli, Bengaluru Rural",
        preferredLanguage: "hi",
        verificationStatus: "verified",
        fruitsFarmerId: "KA-FRUITS-7733",
        demo: true,
        createdAt: now(),
      },
      {
        id: "farmer_demo",
        name: "Demo Grower",
        phone: "9000000001",
        role: "farmer",
        village: "Hesaraghatta",
        district: "Bengaluru Rural",
        state: "Karnataka",
        location: "Hesaraghatta, Bengaluru Rural",
        preferredLanguage: "en",
        verificationStatus: "verified",
        fruitsFarmerId: "KA-FRUITS-0000",
        demo: true,
        createdAt: now(),
      },
    ];

    const consumers = [
      {
        id: "consumer_demo",
        name: "Asha Rao",
        phone: "9111122233",
        role: "consumer",
        location: "Bengaluru Rural",
        preferredLanguage: "en",
        demo: true,
        createdAt: now(),
      },
    ];

    const admin = [
      {
        id: "admin_1",
        name: "Community Admin",
        phone: "9999999999",
        role: "admin",
        username: "admin",
        password: "fieldfare",
        demo: true,
      },
    ];

    const crops = [
      {
        id: "crop_tomatoes",
        farmerId: "farmer_ramesh",
        cropName: "Local tomatoes",
        category: "vegetables",
        price: 28,
        unit: "kg",
        quantity: 120,
        quantityUnit: "kg",
        availability: "available",
        location: "Hesaraghatta, Bengaluru Rural",
        distanceKm: 4,
        description:
          "Picked fresh from our farm in Hesaraghatta. Firm, ripe tomatoes, ideal for everyday cooking.",
        harvestNote: "Farm pickup · 7:00 AM – 11:00 AM",
        image: IMAGES.tomatoes,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_spinach",
        farmerId: "farmer_anita",
        cropName: "Fresh spinach",
        category: "vegetables",
        price: 20,
        unit: "bunch",
        quantity: 40,
        quantityUnit: "bunches",
        availability: "available",
        location: "Nelamangala, Bengaluru Rural",
        distanceKm: 5,
        description: "Leafy spinach harvested this morning. Best used the same day.",
        harvestNote: "Farm pickup · 6:30 AM – 10:00 AM",
        image: IMAGES.spinach,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_potatoes",
        farmerId: "farmer_krishna",
        cropName: "Potatoes",
        category: "vegetables",
        price: 25,
        unit: "kg",
        quantity: 200,
        quantityUnit: "kg",
        availability: "available",
        location: "Doddaballapur, Bengaluru Rural",
        distanceKm: 8,
        description: "Locally grown potatoes, good for boiling, frying and curries.",
        harvestNote: "Farm pickup · 8:00 AM – 12:00 PM",
        image: IMAGES.potatoes,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_onions",
        farmerId: "farmer_demo",
        cropName: "Onions",
        category: "vegetables",
        price: 0,
        unit: "kg",
        quantity: 80,
        quantityUnit: "kg",
        availability: "available",
        location: "Hesaraghatta, Bengaluru Rural",
        distanceKm: 6,
        description: "Demo listing with an invalid price for admin moderation.",
        harvestNote: "Price needs correction",
        image: IMAGES.onions,
        approvalStatus: "flagged",
        flagged: true,
        flagReason: "incorrect_price",
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_beans",
        farmerId: "farmer_meena",
        cropName: "French beans",
        category: "vegetables",
        price: 45,
        unit: "kg",
        quantity: 60,
        quantityUnit: "kg",
        availability: "available",
        location: "Hesaraghatta, Bengaluru Rural",
        distanceKm: 4,
        description: "Tender French beans, freshly picked. Farm pickup, 7–11 AM.",
        harvestNote: "Freshly picked. Farm pickup, 7–11 AM.",
        image: IMAGES.beans,
        approvalStatus: "pending",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_mango",
        farmerId: "farmer_lakshmi",
        cropName: "Banganapalli mangoes",
        category: "fruits",
        price: 80,
        unit: "kg",
        quantity: 50,
        quantityUnit: "kg",
        availability: "available",
        location: "Devanahalli, Bengaluru Rural",
        distanceKm: 9,
        description: "Sweet seasonal mangoes from Devanahalli orchards.",
        harvestNote: "Farm pickup · 9:00 AM – 1:00 PM",
        image: IMAGES.mango,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_banana",
        farmerId: "farmer_lakshmi",
        cropName: "Yelakki bananas",
        category: "fruits",
        price: 40,
        unit: "kg",
        quantity: 70,
        quantityUnit: "kg",
        availability: "available",
        location: "Devanahalli, Bengaluru Rural",
        distanceKm: 9,
        description: "Small sweet bananas, packed in bunches.",
        harvestNote: "Farm pickup · 9:00 AM – 1:00 PM",
        image: IMAGES.banana,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_ragi",
        farmerId: "farmer_krishna",
        cropName: "Ragi",
        category: "grains",
        price: 55,
        unit: "kg",
        quantity: 150,
        quantityUnit: "kg",
        availability: "available",
        location: "Doddaballapur, Bengaluru Rural",
        distanceKm: 8,
        description: "Cleaned finger millet from Doddaballapur.",
        harvestNote: "Farm pickup · 8:00 AM – 12:00 PM",
        image: IMAGES.ragi,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_toor",
        farmerId: "farmer_anita",
        cropName: "Toor dal",
        category: "pulses",
        price: 120,
        unit: "kg",
        quantity: 40,
        quantityUnit: "kg",
        availability: "available",
        location: "Nelamangala, Bengaluru Rural",
        distanceKm: 5,
        description: "Locally processed toor dal.",
        harvestNote: "Farm pickup · 6:30 AM – 10:00 AM",
        image: IMAGES.dal,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_cabbage",
        farmerId: "farmer_ramesh",
        cropName: "Cabbage",
        category: "vegetables",
        price: 18,
        unit: "kg",
        quantity: 90,
        quantityUnit: "kg",
        availability: "available",
        location: "Hesaraghatta, Bengaluru Rural",
        distanceKm: 4,
        description: "Compact cabbage heads, harvested this week.",
        harvestNote: "Farm pickup · 7:00 AM – 11:00 AM",
        image: IMAGES.cabbage,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
      {
        id: "crop_chilli",
        farmerId: "farmer_krishna",
        cropName: "Green chillies",
        category: "vegetables",
        price: 48,
        unit: "kg",
        quantity: 25,
        quantityUnit: "kg",
        availability: "unavailable",
        location: "Doddaballapur, Bengaluru Rural",
        distanceKm: 8,
        description: "Currently out until the next picking.",
        harvestNote: "Next harvest in 3 days",
        image: IMAGES.chilli,
        approvalStatus: "approved",
        flagged: false,
        createdAt: now(),
        updatedAt: now(),
      },
    ];

    return {
      users: [...farmers, ...consumers, ...admin],
      crops,
      marketInfo: {
        region: "Bengaluru Rural",
        radiusKm: 10,
        notice: "Direct farm pickup · Arrange payment directly with the grower.",
      },
      images: IMAGES,
      version: 2,
    };
  }

  function readDb() {
    const raw = localStorage.getItem(KEYS.DB);
    if (!raw) {
      const data = seed();
      localStorage.setItem(KEYS.DB, JSON.stringify(data));
      return data;
    }
    try {
      const db = JSON.parse(raw);
      let dirty = false;
      if (db.version !== 2) {
        db.images = IMAGES;
        (db.crops || []).forEach((c) => {
          if (SEEDED_IMAGES[c.id]) c.image = SEEDED_IMAGES[c.id];
          if (c.image && String(c.image).indexOf("unsplash") !== -1) {
            c.image = IMAGES.beans;
          }
        });
        db.version = 2;
        dirty = true;
      }
      if (!db.marketInfo) {
        db.marketInfo = {
          region: "Bengaluru Rural",
          radiusKm: 10,
          notice: "Direct farm pickup · Arrange payment directly with the grower.",
        };
        dirty = true;
      }
      if (dirty) {
        localStorage.setItem(KEYS.DB, JSON.stringify(db));
      }
      return db;
    } catch (e) {
      const data = seed();
      localStorage.setItem(KEYS.DB, JSON.stringify(data));
      return data;
    }
  }

  function writeDb(db) {
    localStorage.setItem(KEYS.DB, JSON.stringify(db));
    return db;
  }

  function uid(prefix) {
    return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  const Store = {
    KEYS,
    IMAGES,
    seed,
    uid,
    getDb: readDb,
    saveDb: writeDb,
    reset() {
      localStorage.removeItem(KEYS.DB);
      localStorage.removeItem(KEYS.LANG);
      localStorage.removeItem(KEYS.SESSION);
      localStorage.removeItem(KEYS.FILTERS);
      localStorage.removeItem(KEYS.PENDING_AUTH);
      return readDb();
    },
    getLang() {
      return localStorage.getItem(KEYS.LANG);
    },
    setLang(lang) {
      localStorage.setItem(KEYS.LANG, lang);
    },
    getTheme() {
      return localStorage.getItem(KEYS.THEME) || "light";
    },
    setTheme(theme) {
      localStorage.setItem(KEYS.THEME, theme);
    },
    getSession() {
      const raw = localStorage.getItem(KEYS.SESSION);
      return raw ? JSON.parse(raw) : null;
    },
    setSession(session) {
      if (!session) localStorage.removeItem(KEYS.SESSION);
      else localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
    },
    getFilters() {
      const raw = localStorage.getItem(KEYS.FILTERS);
      if (!raw) {
        return {
          q: "",
          category: "all",
          location: "all",
          distance: 50,
          priceMin: 0,
          priceMax: 200,
          availableOnly: false,
        };
      }
      try {
        return JSON.parse(raw);
      } catch (e) {
        return {
          q: "",
          category: "all",
          location: "all",
          distance: 50,
          priceMin: 0,
          priceMax: 200,
          availableOnly: false,
        };
      }
    },
    setFilters(filters) {
      localStorage.setItem(KEYS.FILTERS, JSON.stringify(filters));
    },
    getPendingAuth() {
      const raw = localStorage.getItem(KEYS.PENDING_AUTH);
      if (!raw) return null;
      try {
        return JSON.parse(raw);
      } catch (e) {
        return null;
      }
    },
    setPendingAuth(data) {
      if (!data) localStorage.removeItem(KEYS.PENDING_AUTH);
      else localStorage.setItem(KEYS.PENDING_AUTH, JSON.stringify(data));
    },
    getMarketInfo() {
      return readDb().marketInfo;
    },
    setMarketInfo(info) {
      const db = readDb();
      db.marketInfo = Object.assign({}, db.marketInfo || {}, info);
      writeDb(db);
      return db.marketInfo;
    },
    suspiciousReason(c) {
      if (!c) return null;
      if (Number.isNaN(Number(c.price)) || Number(c.price) <= 0) return "invalid_price";
      if (
        Number.isNaN(Number(c.quantity)) ||
        Number(c.quantity) < 0 ||
        (c.availability === "available" && Number(c.quantity) <= 0)
      ) {
        return "invalid_quantity";
      }
      if (!String(c.cropName || "").trim() || !String(c.location || "").trim() || !c.category) {
        return "missing_info";
      }
      return null;
    },
    users() {
      return readDb().users;
    },
    crops() {
      return readDb().crops.filter((c) => c.approvalStatus !== "removed");
    },
    allCrops() {
      return readDb().crops;
    },
    userById(id) {
      return readDb().users.find((u) => u.id === id);
    },
    farmerByFruits(id) {
      const v = String(id || "").trim().toUpperCase();
      return readDb().users.find(
        (u) => u.role === "farmer" && String(u.fruitsFarmerId || "").toUpperCase() === v
      );
    },
    userByPhone(phone, role) {
      const p = String(phone || "").replace(/\D/g, "").slice(-10);
      return readDb().users.find((u) => {
        const up = String(u.phone || "").replace(/\D/g, "").slice(-10);
        return up === p && (!role || u.role === role);
      });
    },
    cropById(id) {
      return readDb().crops.find((c) => c.id === id);
    },
    cropsByFarmer(farmerId) {
      return readDb().crops.filter(
        (c) => c.farmerId === farmerId && c.approvalStatus !== "removed"
      );
    },
    publicCrops() {
      const db = readDb();
      return db.crops.filter((c) => {
        if (c.approvalStatus !== "approved") return false;
        const farmer = db.users.find((u) => u.id === c.farmerId);
        return farmer && farmer.verificationStatus === "verified";
      });
    },
    upsertUser(user) {
      const db = readDb();
      const i = db.users.findIndex((u) => u.id === user.id);
      if (i >= 0) db.users[i] = user;
      else db.users.push(user);
      writeDb(db);
      return user;
    },
    upsertCrop(crop) {
      const db = readDb();
      const i = db.crops.findIndex((c) => c.id === crop.id);
      crop.updatedAt = now();
      if (i >= 0) db.crops[i] = crop;
      else db.crops.push(crop);
      writeDb(db);
      return crop;
    },
    removeCrop(id) {
      const db = readDb();
      const crop = db.crops.find((c) => c.id === id);
      if (crop) {
        crop.approvalStatus = "removed";
        crop.updatedAt = now();
      }
      writeDb(db);
    },
    stats() {
      const db = readDb();
      const farmers = db.users.filter((u) => u.role === "farmer");
      const crops = db.crops.filter((c) => c.approvalStatus !== "removed");
      return {
        farmers: farmers.length,
        pendingFarmers: farmers.filter((f) => f.verificationStatus === "pending").length,
        approvedFarmers: farmers.filter((f) => f.verificationStatus === "verified").length,
        listings: crops.length,
        pendingListings: crops.filter((c) => c.approvalStatus === "pending").length,
        flaggedListings: crops.filter(
          (c) =>
            c.approvalStatus === "flagged" ||
            c.flagged ||
            Boolean(Store.suspiciousReason(c))
        ).length,
      };
    },
  };

  global.Store = Store;
})(window);
