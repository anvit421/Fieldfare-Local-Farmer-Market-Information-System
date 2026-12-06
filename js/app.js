(function () {
  const app = document.getElementById("app");
  const DEMO_OTP = "123456";
  let lastBrowseRoute = "#/market";
  let flashMessage = "";
  let languageChosenThisLoad = false;

  function setFlash(msg) {
    flashMessage = msg || "";
  }

  function consumeFlash() {
    const m = flashMessage;
    flashMessage = "";
    return m;
  }

  function lang() {
    return Store.getLang() || "en";
  }

  function t(key) {
    return I18n.t(lang(), key);
  }

  function go(hash) {
    if (!hash.startsWith("#")) hash = "#" + hash;
    if (location.hash === hash) render();
    else location.hash = hash;
  }

  function session() {
    return Store.getSession();
  }

  function requireRole(role) {
    const s = session();
    if (!s || s.role !== role) {
      if (role === "admin") return go("#/login/admin");
      if (role === "farmer") return go("#/sell");
      return go("#/login/consumer");
    }
    return true;
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function parseHash() {
    const raw = (location.hash || "#/").replace(/^#/, "");
    const [path, query] = raw.split("?");
    const parts = path.split("/").filter(Boolean);
    const params = {};
    if (query) {
      query.split("&").forEach((p) => {
        const [k, v] = p.split("=");
        params[decodeURIComponent(k)] = decodeURIComponent(v || "");
      });
    }
    return { parts, params, path: "/" + parts.join("/") };
  }

  function farmerOf(crop) {
    return Store.userById(crop.farmerId);
  }

  function statusLabel(st) {
    if (st === "verified" || st === "approved") return t("verified");
    if (st === "flagged") return t("flagged");
    if (st === "rejected") return t("rejected");
    return t("pending");
  }

  function formatQty(crop) {
    const u = crop.quantityUnit || crop.unit || "kg";
    const label =
      u === "bunch" || u === "bunches" ? t("unitBunches") : I18n.unitLabel(lang(), u);
    return crop.quantity + " " + label;
  }

  function distanceText(km) {
    return km + " " + t("unitKm") + " " + t("away");
  }

  function langPillLabel() {
    const l = lang();
    if (l === "hi") return "हिन्दी ▾";
    if (l === "kn") return "ಕನ್ನಡ ▾";
    return "English ▾";
  }

  function locationLineText() {
    const info = Store.getMarketInfo();
    if (!info || (info.region === "Bengaluru Rural" && Number(info.radiusKm) === 10)) {
      return t("locationLine");
    }
    return `${info.region} · ${info.radiusKm} ${t("unitKm")}`;
  }

  function defaultCropImage(cropName, category) {
    const n = String(cropName || "").toLowerCase();
    if (n.includes("tomato")) return Store.IMAGES.tomatoes;
    if (n.includes("spinach") || n.includes("palak")) return Store.IMAGES.spinach;
    if (n.includes("potato")) return Store.IMAGES.potatoes;
    if (n.includes("onion")) return Store.IMAGES.onions;
    if (n.includes("bean")) return Store.IMAGES.beans;
    if (n.includes("mango")) return Store.IMAGES.mango;
    if (n.includes("banana")) return Store.IMAGES.banana;
    if (n.includes("ragi") || n.includes("millet")) return Store.IMAGES.ragi;
    if (n.includes("dal") || n.includes("toor") || n.includes("pulse")) return Store.IMAGES.dal;
    if (n.includes("cabbage")) return Store.IMAGES.cabbage;
    if (n.includes("chilli") || n.includes("chili")) return Store.IMAGES.chilli;
    if (category === "fruits") return Store.IMAGES.mango;
    if (category === "grains") return Store.IMAGES.ragi;
    if (category === "pulses") return Store.IMAGES.dal;
    return Store.IMAGES.beans;
  }

  function applyFilters(list, f) {
    return list.filter((c) => {
      const farmer = farmerOf(c);
      if (f.q) {
        const q = f.q.toLowerCase();
        const blob = (
          c.cropName +
          " " +
          (c.category || "") +
          " " +
          (farmer ? farmer.name : "") +
          " " +
          c.location
        ).toLowerCase();
        if (!blob.includes(q)) return false;
      }
      if (f.category && f.category !== "all" && c.category !== f.category) return false;
      if (f.distance && Number(c.distanceKm) > Number(f.distance)) return false;
      if (f.priceMax != null && f.priceMax !== "" && Number(f.priceMax) > 0 && Number(c.price) > Number(f.priceMax))
        return false;
      if (f.priceMin != null && f.priceMin !== "" && Number(c.price) < Number(f.priceMin))
        return false;
      if (f.availableOnly && c.availability !== "available") return false;
      if (f.location && f.location !== "all" && f.location !== "Bengaluru Rural") {
        const loc = (c.location || "").toLowerCase();
        if (!loc.includes(String(f.location).toLowerCase())) return false;
      }
      return true;
    });
  }

  function userInitials(user) {
    const parts = String((user && user.name) || "U").trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }

  function profileControl() {
    const s = session();
    const user = s && s.userId ? Store.userById(s.userId) : null;
    if (!s || !user) {
      return `<a class="login-pill" href="#/login">${t("navLogin")}</a>`;
    }
    const roleLabel =
      s.role === "admin"
        ? t("adminBadge")
        : s.role === "farmer"
          ? t("farmerBadge")
          : t("buyerTitle");
    const profileHref =
      s.role === "admin"
        ? "#/admin/profile"
        : s.role === "farmer"
          ? "#/farmer/profile"
          : "#/consumer/profile";
    const dashHref =
      s.role === "admin"
        ? "#/admin"
        : s.role === "farmer"
          ? "#/farmer"
          : "#/market";
    const dashLabel =
      s.role === "admin"
        ? t("adminDashboard")
        : s.role === "farmer"
          ? t("myWorkspace")
          : t("navMarket");
    return `
      <div class="profile-wrap">
        <button type="button" class="profile-avatar" data-action="toggle-profile" aria-label="${escapeHtml(t("openProfileMenu"))}" title="${escapeHtml(user.name)}">${escapeHtml(userInitials(user))}</button>
        <div class="profile-menu" id="profileMenu">
          <div class="profile-menu-head">
            <strong>${escapeHtml(user.name)}</strong>
            <div class="tiny">${escapeHtml(roleLabel)}${user.phone ? " · +91 " + escapeHtml(user.phone) : ""}</div>
          </div>
          <a href="${profileHref}">${t("checkProfile")}</a>
          <a href="${dashHref}">${dashLabel}</a>
          <a href="#/login">${t("switchAccount")}</a>
          <button type="button" class="profile-logout-btn" data-action="logout">${t("logout")}</button>
        </div>
      </div>`;
  }

  function nav(active) {
    const s = session();
    const role = s && s.role;
    const sellHref = role === "farmer" ? "#/farmer" : "#/sell";
    return `
      <header class="topnav">
        <div class="topnav-inner">
          <a class="logo" href="#/">${t("brand")}</a>
          <nav class="nav-links">
            <a class="${active === "market" ? "active" : ""}" href="${session() ? "#/market" : "#/login/consumer/mobile"}">${t("navMarket")}</a>
            <a class="${active === "farmer" ? "active" : ""}" href="${sellHref}">${t("navSell")}</a>
          </nav>
          <div class="nav-spacer"></div>
          <div class="nav-meta">
            <span class="loc-label">${escapeHtml(locationLineText())}</span>
            <div class="lang-wrap">
              <button class="pill" type="button" data-action="toggle-lang">${langPillLabel()}</button>
              <div class="lang-menu" id="langMenu">
                <button type="button" data-action="set-lang" data-lang="en" class="${lang() === "en" ? "active" : ""}">English</button>
                <button type="button" data-action="set-lang" data-lang="hi" class="${lang() === "hi" ? "active" : ""}">हिन्दी</button>
                <button type="button" data-action="set-lang" data-lang="kn" class="${lang() === "kn" ? "active" : ""}">ಕನ್ನಡ</button>
                <hr class="sep" style="margin:6px 0">
                <a href="#/language" style="display:block;padding:8px 12px;font-size:13px;color:var(--muted);font-weight:600">${t("langWelcomeLink")}</a>
              </div>
            </div>
            <button class="pill theme-toggle" type="button" data-action="toggle-theme" aria-label="${escapeHtml(t(Store.getTheme() === "dark" ? "lightMode" : "darkMode"))}" title="${escapeHtml(t(Store.getTheme() === "dark" ? "lightMode" : "darkMode"))}">
              <span aria-hidden="true">${Store.getTheme() === "dark" ? "☀" : "☾"}</span>
              <span>${t(Store.getTheme() === "dark" ? "lightMode" : "darkMode")}</span>
            </button>
            ${profileControl()}
          </div>
        </div>
      </header>`;
  }

  function footer() {
    return `
      <footer class="site-footer">
        <div class="inner">
          <div class="footer-brand">
            <img class="footer-farmer" src="${Store.IMAGES.farmer}" alt="" aria-hidden="true">
            <span><strong>${t("brand")}</strong> · ${t("footerTag")}</span>
          </div>
          <div><button type="button" data-action="reset-demo">${t("resetDemo")}</button>
            ${session() ? ` · <button type="button" data-action="logout">${t("logout")}</button>` : ""}
          </div>
        </div>
      </footer>`;
  }

  function mobileNav(mode) {
    const s = session();
    if (mode === "farmer" || (s && s.role === "farmer" && mode !== "consumer")) {
      return `
        <nav class="mobile-nav">
          <a href="#/farmer">${t("navMyCrops")}</a>
          <a href="#/farmer/add">${t("addCropNav")}</a>
          <a href="#/login">${t("navSwitch")}</a>
        </nav>`;
    }
    if (mode === "admin" || (s && s.role === "admin" && mode !== "consumer")) {
      return `
        <nav class="mobile-nav">
          <a href="#/admin">${t("review")}</a>
          <a href="#/market">${t("navMarket")}</a>
          <a href="#/login">${t("navSwitch")}</a>
        </nav>`;
    }
    return `
      <nav class="mobile-nav">
        <a href="${s ? "#/market" : "#/login/consumer/mobile"}">${t("navMarket")}</a>
        <a href="#/sell">${t("navSell")}</a>
        <a href="${s ? (s.role === "consumer" ? "#/consumer/profile" : "#/login") : "#/login"}">${s && s.role === "consumer" ? t("checkProfile") : t("navLogin")}</a>
      </nav>`;
  }

  function layout(content, opts) {
    opts = opts || {};
    const msg = consumeFlash();
    return `
      <div class="shell">
        ${nav(opts.active)}
        <main class="page">
          ${msg ? `<div class="flash" role="status">${escapeHtml(msg)}</div>` : ""}
          ${content}
        </main>
        ${footer()}
        ${mobileNav(opts.mobile)}
      </div>`;
  }

  function cropCard(c, compact) {
    const farmer = farmerOf(c);
    const price = I18n.formatPrice(lang(), c.price, c.unit);
    if (compact) {
      return `
        <article class="inline-card">
          <img src="${c.image}" alt="${escapeHtml(c.cropName)}">
          <div>
            <div class="status" style="margin-bottom:4px">${c.availability === "available" ? t("availableNow") : t("unavailable")}</div>
            <h3 style="font-family:var(--serif);font-size:22px">${escapeHtml(c.cropName)}</h3>
            <div class="tiny">${escapeHtml(farmer ? farmer.name : "")} · ${escapeHtml((c.location || "").split(",")[0])} · ${distanceText(c.distanceKm)}</div>
            <div class="price" style="font-size:22px">${price} · <span class="tiny">${formatQty(c)} ${t("qtyAvailable")}</span></div>
            <a class="btn-ghost" href="#/crop/${c.id}">${t("viewCrop")} →</a>
          </div>
        </article>`;
    }
    return `
      <article class="crop-card">
        <img src="${c.image}" alt="${escapeHtml(c.cropName)}">
        <div class="crop-body">
          <div class="status">${c.availability === "available" ? t("availableNow") : t("unavailable")}</div>
          <div class="tiny">${escapeHtml(farmer ? farmer.name : "")} · ${escapeHtml((c.location || "").split(",")[0])} · ${distanceText(c.distanceKm)}</div>
          <h3>${escapeHtml(c.cropName)}</h3>
          <div class="price">${price}</div>
          <div class="tiny">${formatQty(c)} ${t("qtyAvailable")}</div>
          <div style="margin-top:10px"><a class="btn-ghost" href="#/crop/${c.id}">${t("viewCrop")} →</a></div>
        </div>
      </article>`;
  }

  /* ---------- pages ---------- */
  function pageLanguage() {
    return `
      <div class="lang-screen">
        <div class="lang-box">
          <div class="logo">${t("brand")}</div>
          <p class="kicker" style="margin-top:18px">${t("systemName")}</p>
          <h1 style="margin-top:8px">${I18n.t("en", "welcome")}</h1>
          <p class="lede" style="margin:16px auto">${I18n.t("en", "chooseLang")}</p>
          <div class="lang-grid">
            <button type="button" class="lang-card" data-action="pick-lang" data-lang="en">English<small>Continue in English</small></button>
            <button type="button" class="lang-card" data-action="pick-lang" data-lang="hi">हिन्दी<small>हिन्दी में जारी रखें</small></button>
            <button type="button" class="lang-card" data-action="pick-lang" data-lang="kn">ಕನ್ನಡ<small>ಕನ್ನಡದಲ್ಲಿ ಮುಂದುವರಿಸಿ</small></button>
          </div>
        </div>
      </div>`;
  }

  function pageHome() {
    return layout(
      `
      <p class="kicker">${t("systemName")}</p>
      <div class="split">
        <div>
          <h1>${t("heroTitle1")}<br>${t("heroTitle2")}</h1>
          <p class="lede">${t("heroLede")}</p>
          <p class="farmer-to-buyer">${t("farmerToBuyer")}</p>
          <div class="btn-row" style="margin-top:22px">
            <a class="btn" href="#/login/consumer/mobile">${t("findProduce")} →</a>
            <a class="btn-outline" href="#/sell">${t("imFarmer")} →</a>
          </div>
          <div class="chips">
            <span>${t("localProduce")}</span>
            <span>${t("noMiddlemen")}</span>
          </div>
        </div>
        <div class="hero-img">
          <img class="hero-buyer" src="${Store.IMAGES.buyer}" alt="${escapeHtml(t("buyerImageAlt"))}">
          <img class="hero-farmer" src="${Store.IMAGES.farmer}" alt="${escapeHtml(t("farmerImageAlt"))}">
        </div>
      </div>
      <div class="split-3" style="margin-top:28px">
        <div class="card feature"><div class="num">01</div><h3>${t("feat1t")}</h3><p>${t("feat1d")}</p></div>
        <div class="card feature"><div class="num">02</div><h3>${t("feat2t")}</h3><p>${t("feat2d")}</p></div>
        <div class="card feature"><div class="num">03</div><h3>${t("feat3t")}</h3><p>${t("feat3d")}</p></div>
      </div>
      `,
      { active: "home", mobile: "consumer" }
    );
  }

  function pageMarket() {
    lastBrowseRoute = "#/market";
    const f = Store.getFilters();
    const marketInfo = Store.getMarketInfo();
    const crops = applyFilters(Store.publicCrops(), {
      q: "",
      category: f.category || "all",
      location: f.location || "all",
      distance: 50,
      priceMin: 0,
      priceMax: f.priceMax || 200,
      availableOnly: Boolean(f.availableOnly),
    });
    const cat = f.category || "all";
    const hasActiveFilter =
      cat !== "all" ||
      (f.location && f.location !== "all" && f.location !== "Bengaluru Rural") ||
      Number(f.priceMax) < 200 ||
      Boolean(f.availableOnly);

    return layout(
      `
      <p class="kicker">${escapeHtml(locationLineText())}</p>
      <h1>${t("marketTitle")}</h1>
      <p class="lede">${t("marketLede")}</p>
      <form class="search-pill" style="margin-top:22px;max-width:520px" data-form="search">
        <input name="q" value="${escapeHtml(f.q || "")}" placeholder="${escapeHtml(t("searchPlaceholder"))}">
        <button type="submit" aria-label="Search">→</button>
      </form>
      <div class="filters-row">
        <button type="button" class="chip ${cat === "all" ? "sage" : ""}" data-action="set-cat" data-cat="all">${t("allCrops")}</button>
        <button type="button" class="chip ${cat === "vegetables" ? "sage" : ""}" data-action="set-cat" data-cat="vegetables">${t("vegetables")}</button>
        <button type="button" class="chip ${cat === "fruits" ? "sage" : ""}" data-action="set-cat" data-cat="fruits">${t("fruits")}</button>
        <button type="button" class="chip ${cat === "grains" ? "sage" : ""}" data-action="set-cat" data-cat="grains">${t("grains")}</button>
        <button type="button" class="chip ${cat === "pulses" ? "sage" : ""}" data-action="set-cat" data-cat="pulses">${t("pulses")}</button>
        <a class="chip" href="#/filters">${t("filters")}</a>
      </div>
      <div class="market-controls">
        <select data-filter="location" aria-label="${escapeHtml(t("location"))}">
          <option value="all" ${!f.location || f.location === "all" || f.location === "Bengaluru Rural" ? "selected" : ""}>${t("allLocations")}</option>
          <option value="Hesaraghatta" ${f.location === "Hesaraghatta" ? "selected" : ""}>Hesaraghatta</option>
          <option value="Nelamangala" ${f.location === "Nelamangala" ? "selected" : ""}>Nelamangala</option>
          <option value="Doddaballapur" ${f.location === "Doddaballapur" ? "selected" : ""}>Doddaballapur</option>
          <option value="Devanahalli" ${f.location === "Devanahalli" ? "selected" : ""}>Devanahalli</option>
        </select>
        <select data-filter="priceMax" aria-label="${escapeHtml(t("pricePerKg"))}">
          <option value="200" ${!f.priceMax || Number(f.priceMax) >= 200 ? "selected" : ""}>${t("allPrices")}</option>
          <option value="40" ${Number(f.priceMax) === 40 ? "selected" : ""}>₹0 – ₹40</option>
          <option value="80" ${Number(f.priceMax) === 80 ? "selected" : ""}>₹0 – ₹80</option>
        </select>
        <button type="button" class="chip ${f.availableOnly ? "sage" : ""}" data-action="toggle-avail">${t("availableOnly")}</button>
        ${hasActiveFilter ? `<button type="button" class="btn-ghost" data-action="reset-filters">${t("resetFilters")}</button>` : ""}
      </div>
      <div class="crop-grid">
        <aside class="card sage">
          <div class="tiny">${t("yourMarket")}</div>
          <div style="margin:12px 0"><span class="chip sage">${cat === "all" ? t("allCrops") : t(cat)}</span></div>
          <h3 style="font-family:var(--serif);font-size:28px;margin:12px 0">${t("marketPromoTitle")}</h3>
          <p>${t("marketPromoBody")}</p>
        </aside>
        ${
          crops.length
            ? crops.map((c) => cropCard(c)).join("")
            : `<div class="empty" style="grid-column:span 2">
                <h3>${t("noResults")}</h3>
                <p class="muted">${t("noResultsBody")}</p>
                <button type="button" class="btn-outline" style="margin-top:14px" data-action="reset-filters">${t("resetFilters")}</button>
              </div>`
        }
      </div>
      <div class="card" style="margin-top:18px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <strong>${t("straightSource")}</strong>
        <span class="muted">${escapeHtml(marketInfo && marketInfo.notice ? marketInfo.notice : t("checkAvail"))}</span>
      </div>
      <p class="tiny" style="margin-top:12px">${t("sampleMarket")}</p>`,
      { active: "market", mobile: "consumer" }
    );
  }

  function pageFilters() {
    const f = Store.getFilters();
    const cat = f.category || "all";
    const loc = f.location || "all";
    const priceMax = f.priceMax != null ? Number(f.priceMax) : 200;
    return layout(
      `
      <a class="back" href="#/market">← ${t("backMarket")}</a>
      <div class="split">
        <div>
          <p class="kicker">${t("filtersKicker")}</p>
          <h1>${t("filtersTitle")}</h1>
          <p class="lede">${t("filtersLede")}</p>
          <div class="card sage" style="margin-top:24px">
            <h3 style="font-family:var(--serif);font-size:26px">${t("filtersPromoTitle")}</h3>
            <p style="margin-top:8px">${t("filtersPromoBody")}</p>
          </div>
        </div>
        <form class="card" data-form="filters">
          <h3 style="font-family:var(--serif);font-size:28px">${t("lookingFor")}</h3>
          <label>${t("cropName")}</label>
          <input name="q" value="${escapeHtml(f.q || "")}" placeholder="${escapeHtml(t("filterTomato"))}">
          <label>${t("category")}</label>
          <select name="category">
            <option value="all" ${cat === "all" ? "selected" : ""}>${t("allCrops")}</option>
            <option value="vegetables" ${cat === "vegetables" ? "selected" : ""}>${t("vegetables")}</option>
            <option value="fruits" ${cat === "fruits" ? "selected" : ""}>${t("fruits")}</option>
            <option value="grains" ${cat === "grains" ? "selected" : ""}>${t("grains")}</option>
            <option value="pulses" ${cat === "pulses" ? "selected" : ""}>${t("pulses")}</option>
          </select>
          <label>${t("location")}</label>
          <select name="location">
            <option value="all" ${loc === "all" || loc === "Bengaluru Rural" ? "selected" : ""}>${t("allLocations")} (${t("bengaluruRural")})</option>
            <option value="Hesaraghatta" ${loc === "Hesaraghatta" ? "selected" : ""}>Hesaraghatta</option>
            <option value="Nelamangala" ${loc === "Nelamangala" ? "selected" : ""}>Nelamangala</option>
            <option value="Doddaballapur" ${loc === "Doddaballapur" ? "selected" : ""}>Doddaballapur</option>
            <option value="Devanahalli" ${loc === "Devanahalli" ? "selected" : ""}>Devanahalli</option>
          </select>
          <label>${t("distance")}</label>
          <select name="distance">
            <option value="10" ${String(f.distance) === "10" ? "selected" : ""}>${t("within10")}</option>
            <option value="20" ${String(f.distance) === "20" ? "selected" : ""}>${t("within20")}</option>
            <option value="50" ${!f.distance || String(f.distance) === "50" ? "selected" : ""}>${t("within50")}</option>
          </select>
          <label>${t("pricePerKg")}</label>
          <select name="priceMax">
            <option value="200" ${priceMax >= 200 ? "selected" : ""}>${t("allPrices")} (₹0 – ₹200)</option>
            <option value="40" ${priceMax === 40 ? "selected" : ""}>₹0 – ₹40</option>
            <option value="80" ${priceMax === 80 ? "selected" : ""}>₹0 – ₹80</option>
            <option value="120" ${priceMax === 120 ? "selected" : ""}>₹0 – ₹120</option>
          </select>
          <label class="check"><input type="checkbox" name="availableOnly" ${f.availableOnly ? "checked" : ""}>
            <span><strong>${t("availableOnly")}</strong><br><span class="tiny">${t("availableOnlyHint")}</span></span>
          </label>
          <button class="btn block" type="submit">${t("showMatching")} →</button>
          <button class="btn-outline block" type="button" data-action="reset-filters" style="margin-top:10px">${t("resetFilters")}</button>
        </form>
      </div>`,
      { active: "market", mobile: "consumer" }
    );
  }

  function pageResults() {
    lastBrowseRoute = "#/results";
    const f = Store.getFilters();
    const list = applyFilters(Store.publicCrops(), f);
    const qLabel = f.q || (f.category && f.category !== "all" ? t(f.category) : t("allCrops"));
    const locLabel = !f.location || f.location === "all" ? t("bengaluruRural") : f.location;
    const distKey = f.distance == 10 ? "within10" : f.distance == 20 ? "within20" : "within50";
    const priceLabel = !f.priceMax || Number(f.priceMax) >= 200 ? t("allPrices") : `₹0 – ₹${Number(f.priceMax)}`;
    const availText = f.availableOnly ? ` · ${t("availableOnly")}` : "";

    return layout(
      `
      <a class="back" href="#/market">← ${t("backMarket")}</a>
      <p class="kicker">${t("resultsKicker")}</p>
      <h1>${escapeHtml(qLabel)}, ${t("resultsTitle")}</h1>
      <div class="card sage" style="margin:18px 0">
        <div class="tiny">${t("yourSearch")}</div>
        <div><strong>${escapeHtml(qLabel)} · ${escapeHtml(locLabel)} · ${priceLabel}</strong></div>
        <div class="tiny" style="margin-top:8px">${t(distKey)}${availText} · ${list.length} ${list.length === 1 ? t("matchingListing") : t("matchingListings")}</div>
      </div>
      ${
        list.length
          ? list.map((c) => cropCard(c, true)).join('<div style="height:12px"></div>')
          : `<div class="empty">
              <h3>${t("noResults")}</h3>
              <p class="muted">${t("noResultsBody")}</p>
              <button type="button" class="btn-outline" style="margin-top:14px" data-action="reset-filters">${t("resetFilters")}</button>
            </div>`
      }
      <div class="card" style="margin-top:16px">
        <strong>${t("straightSource")}</strong>
        <p class="muted">${t("checkAvail")}</p>
        <div class="btn-row" style="margin-top:12px">
          <a class="btn-outline" href="#/filters">${t("changeFilters")}</a>
          <button type="button" class="btn-ghost" data-action="reset-filters">${t("resetFilters")}</button>
        </div>
      </div>`,
      { active: "market", mobile: "consumer" }
    );
  }

  function pageCrop(id) {
    const c = Store.cropById(id);
    const s = session();
    const farmer = c ? farmerOf(c) : null;
    const isOwnerOrAdmin =
      s && ((s.role === "admin") || (s.role === "farmer" && c && c.farmerId === s.userId));
    const isPublic =
      c && c.approvalStatus === "approved" && farmer && farmer.verificationStatus === "verified";

    if (!c || c.approvalStatus === "removed" || (!isPublic && !isOwnerOrAdmin)) {
      return layout(
        `<a class="back" href="${lastBrowseRoute}">← ${lastBrowseRoute === "#/results" ? t("backResults") : t("backMarket")}</a>
         <div class="empty"><h3>${t("noResults")}</h3></div>`,
        { active: "market", mobile: "consumer" }
      );
    }

    const verified = farmer && farmer.verificationStatus === "verified";
    return layout(
      `
      <a class="back" href="${lastBrowseRoute}">← ${lastBrowseRoute === "#/results" ? t("backResults") : t("backMarket")}</a>
      <div class="detail-hero">
        <img src="${c.image}" alt="${escapeHtml(c.cropName)}">
        <div>
          <div class="status">${c.availability === "available" ? t("availableNow") : t("unavailable")} · ${t("updatedToday")}</div>
          <h1>${escapeHtml(c.cropName)}</h1>
          <div style="display:flex;gap:24px;align-items:baseline;margin:8px 0 16px;flex-wrap:wrap">
            <div class="price">${I18n.formatPrice(lang(), c.price, c.unit)}</div>
            <div class="qty">${formatQty(c)} ${t("qtyAvailable")}</div>
          </div>
          <p>${escapeHtml(c.description || "")}</p>
          <div class="card sage" style="margin:18px 0">
            <strong>${escapeHtml(farmer ? farmer.name : "")} · ${verified ? t("verified") : t("pending")}</strong>
            <div class="tiny">${escapeHtml(c.location)} · ${distanceText(c.distanceKm)}</div>
            <div>${escapeHtml(c.harvestNote || t("dailyPickup"))}</div>
          </div>
          <a class="btn block" href="#/contact/${farmer ? farmer.id : ""}?crop=${c.id}">${t("viewFarmer")} →</a>
          <div class="card sage" style="margin-top:16px">
            <h3>${t("directFarmer")}</h3>
            <p>${t("directFarmerBody")}</p>
          </div>
        </div>
      </div>
      <p class="tiny" style="margin-top:12px">${t("sampleListing")}</p>`,
      { active: "market", mobile: "consumer" }
    );
  }

  function pageContact(farmerId, cropId) {
    const farmer = Store.userById(farmerId);
    const crop = cropId ? Store.cropById(cropId) : Store.cropsByFarmer(farmerId)[0];
    if (!farmer) {
      return layout(
        `<a class="back" href="#/market">← ${t("backMarket")}</a><div class="empty">${t("noResults")}</div>`,
        { active: "market", mobile: "consumer" }
      );
    }
    const verified = farmer.verificationStatus === "verified";
    const tel = farmer.phone ? "tel:+91" + String(farmer.phone).replace(/\D/g, "").slice(-10) : "#";
    return layout(
      `
      <a class="back" href="${crop ? "#/crop/" + crop.id : "#/market"}">← ${t("backCrop")}</a>
      <p class="kicker">${t("contactKicker")}</p>
      <h1>${t("contactTitle")}</h1>
      <p class="lede">${t("contactLede")}</p>
      <div class="split" style="margin-top:22px">
        <div class="card">
          <h2>${escapeHtml(farmer.name)}</h2>
          <p class="muted">${verified ? t("verifiedFarmer") : t("pendingFarmer")} · ${escapeHtml(farmer.location || farmer.village)}</p>
          <label>${t("phoneSample")}</label>
          <input type="text" readonly value="+91 ${escapeHtml(farmer.phone)}">
          <label>${t("preferredLang")}</label>
          <input type="text" readonly value="${escapeHtml(farmer.preferredLanguage === "kn" ? t("langKnEn") : I18n.langName(farmer.preferredLanguage, lang()))}">
          <p class="tiny" style="margin-top:10px">${t("mentionCrop")} "${escapeHtml(crop ? crop.cropName : "")}" ${t("whenYouCall")}</p>
          <a class="btn block" style="margin-top:14px" href="${tel}">${t("callFarmer")}</a>
        </div>
        <div>
          <div class="card sage">
            <h3 style="font-family:var(--serif);font-size:28px">${t("meetGate")}</h3>
            <p>${escapeHtml(farmer.location || t("hesaraVillage"))}</p>
            <p>${escapeHtml(crop && crop.harvestNote ? crop.harvestNote : t("dailyPickup"))}</p>
            <p style="margin-top:8px">${t("confirmPickup")}</p>
          </div>
          <a class="btn block" style="margin-top:14px" href="#/market">${t("keepBrowsing")} →</a>
        </div>
      </div>
      <p class="tiny" style="margin-top:12px">${t("prototypePhone")}</p>`,
      { active: "market", mobile: "consumer" }
    );
  }

  function pageLoginHub() {
    const s = session();
    const currentUser = s && s.userId ? Store.userById(s.userId) : null;
    const currentProfileHref =
      s && s.role === "admin"
        ? "#/admin/profile"
        : s && s.role === "farmer"
          ? "#/farmer/profile"
          : "#/consumer/profile";
    return layout(
      `
      <p class="kicker">${t("loginHubKicker")}</p>
      <h1>${t("loginHubTitle")}</h1>
      <p class="lede">${t("loginHubLede")}</p>
      ${
        currentUser
          ? `<div class="card sage" style="margin-top:18px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
              <div>
                <strong>${escapeHtml(currentUser.name)}</strong>
                <div class="tiny">${escapeHtml(s.role === "admin" ? t("adminBadge") : s.role === "farmer" ? t("farmerBadge") : t("buyerTitle"))}</div>
              </div>
              <div class="btn-row">
                <a class="btn-outline" href="${currentProfileHref}">${t("checkProfile")}</a>
                <button type="button" class="btn-danger" data-action="logout">${t("logout")}</button>
              </div>
            </div>`
          : ""
      }
      <div class="split-3" style="margin-top:24px">
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:16px">
          <div>
            <div class="kicker">01</div>
            <h2>${t("buyerTitle")}</h2>
            <p class="muted" style="margin-top:8px">${t("buyerDesc")}</p>
          </div>
          <div>
            <a class="btn block" href="#/login/consumer/mobile">${t("buyerLoginBtn")} →</a>
            <a class="btn-outline block" style="margin-top:8px" href="#/register/consumer">${t("registerConsumer")}</a>
          </div>
        </div>
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:16px">
          <div>
            <div class="kicker">02</div>
            <h2>${t("farmerSellerTitle")}</h2>
            <p class="muted" style="margin-top:8px">${t("farmerSellerDesc")}</p>
          </div>
          <div>
            <a class="btn block" href="#/login/farmer">${t("farmerSellerBtn")} →</a>
            <a class="btn-outline block" style="margin-top:8px" href="#/sell">${t("registerFarmer")}</a>
          </div>
        </div>
        <div class="card" style="display:flex;flex-direction:column;justify-content:space-between;gap:16px">
          <div>
            <div class="kicker">03</div>
            <h2>${t("adminRoleTitle")}</h2>
            <p class="muted" style="margin-top:8px">${t("adminRoleDesc")}</p>
          </div>
          <div>
            <a class="btn block" href="#/login/admin">${t("adminLoginBtn")} →</a>
          </div>
        </div>
      </div>`,
      { active: "login", mobile: "consumer" }
    );
  }

  function pageAdminProfile() {
    if (!requireRole("admin")) return "";
    const admin = Store.userById(session().userId);
    if (!admin) {
      Store.setSession(null);
      return go("#/login/admin");
    }
    return layout(
      `
      <a class="back" href="#/admin">← ${t("adminDashboard")}</a>
      <h1>${t("adminProfile")}</h1>
      <div class="card" style="max-width:540px;margin-top:16px">
        <p><span class="badge">${t("adminBadge")}</span></p>
        <label>${t("fullName")}</label>
        <input type="text" readonly value="${escapeHtml(admin.name)}">
        <label>${t("adminUser")}</label>
        <input type="text" readonly value="${escapeHtml(admin.username || "admin")}">
        <label>${t("mobileSample")}</label>
        <input type="text" readonly value="+91 ${escapeHtml(admin.phone || "")}">
        <div class="btn-row" style="margin-top:18px">
          <a class="btn" href="#/admin">${t("adminDashboard")} →</a>
          <button type="button" class="btn-danger" data-action="logout">${t("logout")}</button>
        </div>
      </div>`,
      { active: "admin", mobile: "admin" }
    );
  }

  function pageSell() {
    const s = session();
    if (s && s.role === "farmer") return go("#/farmer");
    const pending = Store.getPendingAuth();
    const prefillPhone = pending && pending.role === "farmer" && pending.phone ? pending.phone : "";
    return layout(
      `
      <div class="split">
        <div>
          <p class="kicker">${t("growKicker")}</p>
          <h1>${t("farmerHero1")}<br>${t("farmerHero2")}</h1>
          <p class="lede">${t("farmerHeroLede")}</p>
        </div>
        <form class="card" data-form="farmer-register">
          <label>${t("fullName")}</label>
          <input name="name" placeholder="Ravi Kumar" required>
          <label>${t("mobileSample")}</label>
          <input name="phone" type="tel" value="${escapeHtml(prefillPhone)}" placeholder="9876543210" required>
          <label>${t("villageField")}</label>
          <input name="village" placeholder="Hesaraghatta" required>
          <label>${t("district")}</label>
          <input name="district" value="Bengaluru Rural" required>
          <label>${t("state")}</label>
          <input name="state" value="Karnataka" required>
          <label>${t("preferredLang")}</label>
          <select name="preferredLanguage">
            <option value="kn">ಕನ್ನಡ</option>
            <option value="en" ${lang() === "en" ? "selected" : ""}>English</option>
            <option value="hi" ${lang() === "hi" ? "selected" : ""}>हिन्दी</option>
          </select>
          <label>${t("fruitsOptional")}</label>
          <input name="fruitsFarmerId" placeholder="KA-FRUITS-0000">
          <p class="error" id="farmerRegErr" hidden></p>
          <button class="btn block" style="margin-top:16px" type="submit">${t("createProfile")} →</button>
          <p class="tiny" style="margin-top:10px">${t("profileToAdmin")}</p>
          <p style="margin-top:12px"><a href="#/login/farmer">${t("farmerLogin")} →</a></p>
        </form>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageFarmerLogin() {
    return layout(
      `
      <a class="back" href="#/role">← ${t("backRole")}</a>
      <p class="kicker">${t("growKicker")}</p>
      <h1>${t("loginHow")}</h1>
      <div class="auth-options">
        <a class="card" href="#/login/farmer/fruits"><h3>${t("fruitsLogin")}</h3><p class="muted">${t("fruitsHint")}</p></a>
        <a class="card" href="#/login/farmer/mobile"><h3>${t("mobileLogin")}</h3><p class="muted">${t("demoOtp")}</p></a>
      </div>
      <div class="btn-row" style="margin-top:14px">
        <a class="btn-outline" href="#/sell">${t("registerFarmer")} →</a>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageFruits() {
    return layout(
      `
      <a class="back" href="#/login/farmer">← ${t("back")}</a>
      <h1>${t("fruitsLogin")}</h1>
      <p class="lede">${t("fruitsHint")}</p>
      <form class="card" data-form="fruits" style="max-width:520px;margin-top:18px">
        <label>${t("fruitsId")}</label>
        <input name="fruitsId" placeholder="KA-FRUITS-8821" required>
        <p class="error" id="fruitsErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("continue")} →</button>
        <p style="margin-top:12px"><a href="#/login/farmer/mobile">${t("useMobileInstead")} →</a></p>
        <div class="sample-box">
          <strong>${t("sampleIds")}</strong>
          <div>KA-FRUITS-8821 · Ramesh Gowda</div>
          <div>KA-FRUITS-4410 · Anita Farms</div>
          <div>KA-FRUITS-2290 · Krishna Murthy</div>
          <div>KA-FRUITS-7733 · Lakshmi N</div>
          <div class="tiny" style="margin-top:6px">${t("fruitsNotGov")}</div>
        </div>
      </form>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageFruitsVerify() {
    const pending = Store.getPendingAuth();
    if (!pending || pending.type !== "fruits") return go("#/login/farmer/fruits");
    const farmer = pending.userId ? Store.userById(pending.userId) : Store.farmerByFruits(pending.fruitsId);
    return layout(
      `
      <a class="back" href="#/login/farmer/fruits">← ${t("back")}</a>
      <p class="kicker">${t("fruitsNotGov")}</p>
      <h1>${t("fruitsVerifyTitle")}</h1>
      <p class="lede">${t("fruitsVerifyBody")}</p>
      <div class="card" style="max-width:520px;margin-top:18px">
        <p><strong>${escapeHtml(farmer ? farmer.name : pending.fruitsId)}</strong></p>
        <p class="tiny" style="margin-bottom:16px">${escapeHtml(pending.fruitsId)}</p>
        <button type="button" class="btn block" data-action="finish-fruits">${t("completeDemo")} →</button>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageMobileLogin(role) {
    return layout(
      `
      <a class="back" href="${role === "consumer" ? "#/login/consumer" : "#/login/farmer"}">← ${t("back")}</a>
      <h1>${t("mobileLogin")}</h1>
      <p class="lede">${t("demoOtpHint")}</p>
      <form class="card" data-form="send-otp" data-role="${role}" style="max-width:520px;margin-top:18px">
        <label>${t("mobileSample")}</label>
        <input name="phone" type="tel" placeholder="${role === "consumer" ? "9111122233" : "9876543210"}" required>
        <p class="error" id="phoneErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("sendOtp")} →</button>
        ${role === "farmer" ? `<p style="margin-top:12px"><a href="#/login/farmer/fruits">${t("useFruitsInstead")}</a></p>` : ""}
        <div class="sample-box">
          <strong>${t("sampleNumbers")}</strong>
          ${
            role === "consumer"
              ? `<div>9111122233 · Asha Rao</div>`
              : `<div>9876543210 · Ramesh Gowda</div>`
          }
          <div class="tiny" style="margin-top:4px">${t("demoOtp")}</div>
        </div>
      </form>`,
      { active: role === "admin" ? "admin" : role === "farmer" ? "farmer" : "home", mobile: role }
    );
  }

  function pageOtp() {
    const pending = Store.getPendingAuth();
    if (!pending || pending.type !== "otp") return go("#/login/farmer");
    const backHref = pending.role === "consumer" ? "#/login/consumer/mobile" : "#/login/farmer/mobile";
    return layout(
      `
      <a class="back" href="${backHref}">← ${t("back")}</a>
      <h1>${t("otpTitle")}</h1>
      <p class="lede">${t("otpLede")}</p>
      <form class="card" data-form="verify-otp" style="max-width:520px;margin-top:18px">
        <p class="tiny" style="margin-bottom:8px">${t("otpForPhone")} <strong>+91 ${escapeHtml(pending.phone)}</strong></p>
        <label>${t("otpLabel")}</label>
        <input name="otp" inputmode="numeric" maxlength="6" placeholder="123456" required>
        <p class="error" id="otpErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("verifyOtp")} →</button>
      </form>`,
      { active: pending.role === "farmer" ? "farmer" : "home", mobile: pending.role }
    );
  }

  function pageConsumerLogin() {
    const s = session();
    if (s && s.role === "consumer") return go("#/consumer/profile");
    return layout(
      `
      <a class="back" href="#/role">← ${t("backRole")}</a>
      <h1>${t("consumerTitle")}</h1>
      <p class="lede">${t("consumerLede")}</p>
      <div class="btn-row" style="margin-top:18px">
        <a class="btn-outline" href="#/login/consumer/mobile">${t("mobileLogin")} →</a>
      </div>
      <p style="margin-top:16px"><a href="#/register/consumer">${t("needAccount")} →</a></p>`,
      { active: "home", mobile: "consumer" }
    );
  }

  function pageConsumerRegister() {
    const pending = Store.getPendingAuth();
    return layout(
      `
      <a class="back" href="#/login/consumer">← ${t("back")}</a>
      <h1>${t("createConsumer")}</h1>
      <form class="card" data-form="consumer-register" style="max-width:520px;margin-top:18px">
        <label>${t("fullName")}</label>
        <input name="name" placeholder="Asha Rao" required>
        <label>${t("mobileSample")}</label>
        <input name="phone" type="tel" value="${escapeHtml(pending && pending.phone ? pending.phone : "")}" placeholder="9111122233" required>
        <label>${t("village")}</label>
        <input name="location" value="Bengaluru Rural" required>
        <label>${t("preferredLang")}</label>
        <select name="preferredLanguage">
          <option value="en" ${lang() === "en" ? "selected" : ""}>English</option>
          <option value="hi" ${lang() === "hi" ? "selected" : ""}>हिन्दी</option>
          <option value="kn" ${lang() === "kn" ? "selected" : ""}>ಕನ್ನಡ</option>
        </select>
        <p class="error" id="consumerRegErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("createConsumer")} →</button>
      </form>`,
      { active: "home", mobile: "consumer" }
    );
  }

  function pageConsumerProfile() {
    if (!requireRole("consumer")) return "";
    const c = Store.userById(session().userId);
    if (!c) {
      Store.setSession(null);
      return go("#/login/consumer");
    }
    return layout(
      `
      <a class="back" href="#/market">← ${t("backMarket")}</a>
      <h1>${t("consumerProfile")}</h1>
      <form class="card" data-form="consumer-profile" style="max-width:540px;margin-top:16px">
        <label>${t("fullName")}</label>
        <input name="name" value="${escapeHtml(c.name)}" required>
        <label>${t("mobileSample")}</label>
        <input name="phone" type="tel" value="${escapeHtml(c.phone)}" required>
        <label>${t("village")}</label>
        <input name="location" value="${escapeHtml(c.location || "")}" required>
        <label>${t("preferredLang")}</label>
        <select name="preferredLanguage">
          <option value="en" ${c.preferredLanguage === "en" ? "selected" : ""}>English</option>
          <option value="hi" ${c.preferredLanguage === "hi" ? "selected" : ""}>हिन्दी</option>
          <option value="kn" ${c.preferredLanguage === "kn" ? "selected" : ""}>ಕನ್ನಡ</option>
        </select>
        <p class="error" id="consumerProfErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("saveProfile")}</button>
        <button type="button" class="btn-outline block" style="margin-top:10px" data-action="logout">${t("logout")}</button>
      </form>`,
      { active: "market", mobile: "consumer" }
    );
  }

  function pageAdminLogin() {
    const s = session();
    if (s && s.role === "admin") return go("#/admin");
    return layout(
      `
      <a class="back" href="#/role">← ${t("backRole")}</a>
      <p class="kicker">${t("adminKicker")}</p>
      <h1>${t("adminLogin")}</h1>
      <form class="card" data-form="admin-login" style="max-width:520px;margin-top:18px">
        <div class="sample-box"><strong>${t("demoCreds")}</strong><div>admin / fieldfare</div></div>
        <label for="adminUserInput">${t("adminUser")}</label>
        <input id="adminUserInput" name="username" value="admin" required>
        <label for="adminPassInput">${t("adminPass")}</label>
        <input id="adminPassInput" name="password" type="password" value="fieldfare" required>
        <p class="error" id="adminErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("signIn")} →</button>
      </form>`,
      { active: "admin", mobile: "admin" }
    );
  }

  function farmerStats(farmer) {
    const crops = Store.cropsByFarmer(farmer.id);
    const live = crops.filter((c) => c.approvalStatus === "approved").length;
    const review = crops.filter((c) => c.approvalStatus === "pending").length;
    return { crops, live, review };
  }

  function pageFarmerDash() {
    if (!requireRole("farmer")) return "";
    const farmer = Store.userById(session().userId);
    if (!farmer) {
      Store.setSession(null);
      return go("#/sell");
    }
    const { crops, live, review } = farmerStats(farmer);
    const first = (farmer.name || "").split(" ")[0];
    const listings = crops
      .map(
        (c) => `
        <div class="card" style="margin-bottom:12px">
          <div class="status">${statusLabel(c.approvalStatus)}</div>
          <div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">
            <div>
              <h3 style="font-family:var(--serif);font-size:28px">${escapeHtml(c.cropName)}</h3>
              <div class="price" style="font-size:24px">${I18n.formatPrice(lang(), c.price, c.unit)}</div>
              <div class="tiny">${escapeHtml(c.location)} · ${c.availability === "available" ? t("availableNow") : t("unavailable")}</div>
            </div>
            <div class="tiny">${formatQty(c)} ${t("qtyAvailable")}</div>
          </div>
          <div class="btn-row" style="margin-top:12px">
            <a class="btn-outline" href="#/farmer/edit/${c.id}">${t("editListing")}</a>
            <a class="btn-outline" href="#/farmer/remove/${c.id}">${t("removeListing")}</a>
          </div>
        </div>`
      )
      .join("");
    return layout(
      `
      <p class="kicker">${t("workspace")}</p>
      <h1>${t("hello")}, ${escapeHtml(first)}.</h1>
      <p class="lede">${t("letNeighbour")}</p>
      ${
        farmer.verificationStatus !== "verified"
          ? `<div class="card amber" style="margin:16px 0"><strong>${farmer.verificationStatus === "rejected" ? t("rejected") : t("pendingBanner")}</strong><p>${t("pendingBannerBody")}</p></div>`
          : `<div class="card sage" style="margin:16px 0"><strong>${t("verifiedFarmer")}</strong></div>`
      }
      <div class="card soft" style="margin-bottom:16px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center">
        <div>
          <strong>${escapeHtml(farmer.name)}</strong>
          <div class="tiny">${escapeHtml(farmer.location || "")} · +91 ${escapeHtml(farmer.phone)}${farmer.fruitsFarmerId ? " · " + escapeHtml(farmer.fruitsFarmerId) : ""}</div>
        </div>
        <div class="btn-row">
          <a class="btn" href="#/farmer/add">+ ${t("addCrop")}</a>
          <a class="btn-outline" href="#/farmer/profile">${t("farmerProfile")}</a>
        </div>
      </div>
      <div class="two" style="margin-bottom:16px">
        <div class="stat"><b>${live}</b>${t("liveCrops")}</div>
        <div class="stat"><b>${review}</b>${t("inReview")}</div>
      </div>
      ${
        crops.length
          ? `<h2 style="margin:12px 0 10px">${t("myListings")}</h2>${listings}
             <div class="card sage"><h3>${t("whatNext")}</h3><p>${t("whatNextBody")}</p></div>`
          : `<div class="card sage">
              <h2>${t("freshStart")}</h2>
              <p>${t("freshStartBody")}</p>
              <a class="btn" style="margin-top:14px" href="#/farmer/add">+ ${t("addFirst")}</a>
            </div>`
      }
      <p class="tiny" style="margin-top:14px">${t("noCommission")}</p>
      <div class="btn-row" style="margin-top:16px">
        <a class="btn-outline" href="#/farmer/add">${t("addCrop")}</a>
        <a class="btn-outline" href="#/farmer/profile">${t("farmerProfile")}</a>
        <a class="btn-outline" href="#/role">${t("backRole")}</a>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function cropForm(c, mode, farmer) {
    c = c || {};
    const defaultLoc = c.location || (farmer && farmer.location) || "Hesaraghatta, Bengaluru Rural";
    return `
      <form class="card" data-form="${mode}" ${c.id ? 'data-id="' + c.id + '"' : ""}>
        <label>${t("cropName")}</label>
        <input name="cropName" value="${escapeHtml(c.cropName || "")}" placeholder="French beans" required>
        <label>${t("category")}</label>
        <select name="category">
          <option value="vegetables" ${c.category === "vegetables" || !c.category ? "selected" : ""}>${t("vegetables")}</option>
          <option value="fruits" ${c.category === "fruits" ? "selected" : ""}>${t("fruits")}</option>
          <option value="grains" ${c.category === "grains" ? "selected" : ""}>${t("grains")}</option>
          <option value="pulses" ${c.category === "pulses" ? "selected" : ""}>${t("pulses")}</option>
        </select>
        <div class="two">
          <div><label>${t("priceLabel")}</label><input name="price" type="number" min="1" step="1" value="${c.price != null ? c.price : ""}" placeholder="45" required></div>
          <div><label>${t("qtyAvail")}</label><input name="quantity" type="number" min="0" step="1" value="${c.quantity != null ? c.quantity : ""}" placeholder="60" required></div>
        </div>
        <label>${t("unitLabel")}</label>
        <select name="unit">
          <option value="kg" ${!c.unit || c.unit === "kg" ? "selected" : ""}>${t("unitKg")}</option>
          <option value="bunch" ${c.unit === "bunch" ? "selected" : ""}>${t("unitBunch")}</option>
        </select>
        <label>${t("availability")}</label>
        <select name="availability">
          <option value="available" ${c.availability !== "unavailable" ? "selected" : ""}>${t("available")}</option>
          <option value="unavailable" ${c.availability === "unavailable" ? "selected" : ""}>${t("unavailable")}</option>
        </select>
        <label>${t("pickupLocation")}</label>
        <input name="location" value="${escapeHtml(defaultLoc)}" required>
        <label>${t("harvestNote")}</label>
        <input name="harvestNote" value="${escapeHtml(c.harvestNote || "")}" placeholder="Freshly picked. Farm pickup, 7–11 AM.">
        <label>${t("cropImage")}</label>
        <input name="image" type="file" accept="image/*">
        <p class="error" id="cropErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${mode === "edit-crop" ? t("saveChanges") : t("submitReview")} →</button>
        <a class="btn-outline block" style="margin-top:10px" href="#/farmer">${t("cancel")}</a>
      </form>`;
  }

  function pageAddCrop() {
    if (!requireRole("farmer")) return "";
    const farmer = Store.userById(session().userId);
    if (!farmer) {
      Store.setSession(null);
      return go("#/sell");
    }
    return layout(
      `
      <a class="back" href="#/farmer">← ${t("backWorkspace")}</a>
      <div class="split">
        <div>
          <p class="kicker">${t("shareHarvest")}</p>
          <h1>${t("addCrop")}</h1>
          <p class="lede">${t("addCropLede")}</p>
          <div class="card sage" style="margin-top:22px">
            <h3 style="font-family:var(--serif);font-size:28px">${t("priceProduce")}</h3>
            <p>${t("priceProduceBody")}</p>
            <p class="tiny">${t("farmPickup")}</p>
          </div>
        </div>
        ${cropForm(null, "add-crop", farmer)}
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageSubmitted() {
    if (!requireRole("farmer")) return "";
    const farmer = Store.userById(session().userId);
    if (!farmer) {
      Store.setSession(null);
      return go("#/sell");
    }
    const { crops, live, review } = farmerStats(farmer);
    const last = crops[crops.length - 1];
    return layout(
      `
      <p class="kicker">${t("workspace")}</p>
      <h1>${t("cropSubmitted")}</h1>
      <div class="success-banner"><strong>${t("harvestCloser")}</strong><p>${t("harvestCloserBody")}</p></div>
      <div class="split">
        <div>
          <h3 style="margin-bottom:10px">${t("myListings")}</h3>
          ${
            last
              ? `<div class="card"><div class="status">${statusLabel(last.approvalStatus)}</div><h2>${escapeHtml(last.cropName)}</h2>
                 <div class="price">${I18n.formatPrice(lang(), last.price, last.unit)}</div>
                 <div class="tiny">${formatQty(last)} ${t("qtyAvailable")}</div>
                 <a class="btn-outline block" style="margin-top:12px" href="#/farmer/edit/${last.id}">${t("editListing")}</a></div>`
              : ""
          }
        </div>
        <div class="card sage">
          <div class="tiny">${live} ${t("live")} · ${review} ${t("inReview")}</div>
          <h3>${t("whatNext")}</h3>
          <p>${t("whatNextBody")}</p>
        </div>
      </div>
      <div class="btn-row" style="margin-top:16px">
        <a class="btn" href="#/farmer">${t("backWorkspace")}</a>
        <a class="btn-outline" href="#/farmer/add">+ ${t("addCrop")}</a>
        <a class="btn-outline" href="#/role">${t("backRole")}</a>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageEditCrop(id) {
    if (!requireRole("farmer")) return "";
    const farmer = Store.userById(session().userId);
    const c = Store.cropById(id);
    if (!c || c.farmerId !== session().userId || c.approvalStatus === "removed") return go("#/farmer");
    return layout(
      `
      <a class="back" href="#/farmer">← ${t("backWorkspace")}</a>
      <div class="split">
        <div>
          <p class="kicker">${t("shareHarvest")}</p>
          <h1>${t("editCrop")}</h1>
          <p class="lede">${t("editLede")}</p>
          <div class="card sage" style="margin-top:22px">
            <h3>${t("keepBuyers")}</h3>
            <p>${t("priceProduceBody")}</p>
          </div>
        </div>
        ${cropForm(c, "edit-crop", farmer)}
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageSaved(id) {
    if (!requireRole("farmer")) return "";
    const farmer = Store.userById(session().userId);
    if (!farmer) {
      Store.setSession(null);
      return go("#/sell");
    }
    const c = Store.cropById(id) || Store.cropsByFarmer(farmer.id)[0];
    const { live, review } = farmerStats(farmer);
    return layout(
      `
      <h1>${t("changesSaved")}</h1>
      <div class="success-banner"><strong>${t("newPriceIs")} ${c ? I18n.formatPrice(lang(), c.price, c.unit) : ""}.</strong><p>${t("harvestCloserBody")}</p></div>
      ${
        c
          ? `<div class="card"><div class="status">${statusLabel(c.approvalStatus)}</div>
             <h2>${escapeHtml(c.cropName)}</h2>
             <div class="price">${I18n.formatPrice(lang(), c.price, c.unit)}</div>
             <div class="chip sage" style="margin:10px 0">${t("priceUpdated")} · ${I18n.formatPrice(lang(), c.price, c.unit)}</div>
             <a class="btn-outline block" href="#/farmer/remove/${c.id}">${t("removeListing")}</a></div>`
          : ""
      }
      <div class="card sage" style="margin-top:12px"><h3>${t("whatNext")}</h3><p>${t("whatNextBody")}</p>
        <div class="tiny">${live} ${t("live")} · ${review} ${t("inReview")}</div></div>
      <div class="btn-row" style="margin-top:16px">
        <a class="btn" href="#/farmer">${t("backWorkspace")}</a>
        <a class="btn-outline" href="#/role">${t("backRole")}</a>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageRemove(id) {
    if (!requireRole("farmer")) return "";
    const c = Store.cropById(id);
    if (!c || c.farmerId !== session().userId || c.approvalStatus === "removed") return go("#/farmer");
    return layout(
      `
      <a class="back" href="#/farmer">← ${t("keepCrop")}</a>
      <div class="split">
        <div>
          <p class="kicker">${t("workspace")}</p>
          <h1>${t("removeTitle")}</h1>
          <p class="lede">${escapeHtml(c.cropName)} ${t("removeBody")}</p>
          <div class="btn-row" style="margin-top:18px">
            <button type="button" class="btn-danger" data-action="confirm-remove" data-id="${c.id}">${t("yesRemove")}</button>
            <a class="btn-outline" href="#/farmer">${t("noKeep")}</a>
          </div>
          <div class="card amber" style="margin-top:18px"><strong>${t("demoAction")}</strong><p>${t("demoActionBody")}</p></div>
        </div>
        <div class="card">
          <div class="status">${statusLabel(c.approvalStatus)}</div>
          <h2>${escapeHtml(c.cropName)}</h2>
          <div>${I18n.formatPrice(lang(), c.price, c.unit)} · ${formatQty(c)}</div>
          <p class="tiny">${escapeHtml(c.location)}</p>
        </div>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageRemoved(removedName) {
    if (!requireRole("farmer")) return "";
    const farmer = Store.userById(session().userId);
    if (!farmer) {
      Store.setSession(null);
      return go("#/sell");
    }
    const { crops } = farmerStats(farmer);
    const removedLead = removedName
      ? `${escapeHtml(removedName)} ${t("listingRemovedBody")}`
      : t("listingRemoved");
    return layout(
      `
      <h1>${t("listingRemoved")}</h1>
      <div class="success-banner">${removedLead} ${t("profileStay")}</div>
      ${
        crops.length
          ? crops
              .map(
                (c) => `
              <div class="card" style="margin-bottom:12px">
                <div class="status">${statusLabel(c.approvalStatus)}</div>
                <h3>${escapeHtml(c.cropName)}</h3>
                <div class="tiny">${I18n.formatPrice(lang(), c.price, c.unit)} · ${formatQty(c)}</div>
              </div>`
              )
              .join("")
          : `<div class="card"><h2>${t("readyNext")}</h2><p>${t("readyNextBody")}</p>
             <a class="btn" style="margin-top:12px" href="#/farmer/add">+ ${t("addCrop")}</a></div>`
      }
      <div class="btn-row" style="margin-top:16px">
        <a class="btn" href="#/farmer">${t("backWorkspace")}</a>
        <a class="btn-outline" href="#/role">${t("backRole")}</a>
      </div>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function pageFarmerProfile() {
    if (!requireRole("farmer")) return "";
    const f = Store.userById(session().userId);
    if (!f) {
      Store.setSession(null);
      return go("#/sell");
    }
    return layout(
      `
      <a class="back" href="#/farmer">← ${t("backWorkspace")}</a>
      <h1>${t("farmerProfile")}</h1>
      <form class="card" data-form="farmer-profile" style="max-width:560px;margin-top:16px">
        <p><span class="badge ${f.verificationStatus === "verified" ? "" : "amber"}">${statusLabel(f.verificationStatus)}</span></p>
        <label>${t("fullName")}</label>
        <input name="name" value="${escapeHtml(f.name)}" required>
        <label>${t("mobileSample")}</label>
        <input name="phone" type="tel" value="${escapeHtml(f.phone)}" required>
        <label>${t("villageField")}</label>
        <input name="village" value="${escapeHtml(f.village || f.location || "")}" required>
        <label>${t("district")}</label>
        <input name="district" value="${escapeHtml(f.district || "Bengaluru Rural")}" required>
        <label>${t("state")}</label>
        <input name="state" value="${escapeHtml(f.state || "Karnataka")}" required>
        <label>${t("fruitsId")}</label>
        <input name="fruitsFarmerId" value="${escapeHtml(f.fruitsFarmerId || "")}">
        <label>${t("preferredLang")}</label>
        <select name="preferredLanguage">
          <option value="en" ${f.preferredLanguage === "en" ? "selected" : ""}>English</option>
          <option value="hi" ${f.preferredLanguage === "hi" ? "selected" : ""}>हिन्दी</option>
          <option value="kn" ${f.preferredLanguage === "kn" ? "selected" : ""}>ಕನ್ನಡ</option>
        </select>
        <p class="error" id="profileErr" hidden></p>
        <button class="btn block" style="margin-top:16px" type="submit">${t("saveProfile")}</button>
      </form>`,
      { active: "farmer", mobile: "farmer" }
    );
  }

  function suspiciousLabel(reason) {
    if (reason === "invalid_quantity") return t("invalidQuantityReason");
    if (reason === "missing_info") return t("missingInfoReason");
    return t("flaggedIncorrect");
  }

  function pageAdmin() {
    if (!requireRole("admin")) return "";
    const st = Store.stats();
    const farmers = Store.users().filter((u) => u.role === "farmer");
    const pendingFarmers = farmers.filter((u) => u.verificationStatus === "pending");
    const reviewedFarmers = farmers.filter((u) => u.verificationStatus !== "pending");
    const allCrops = Store.crops();
    const flagged = allCrops.filter(
      (c) => c.approvalStatus === "flagged" || c.flagged || Boolean(Store.suspiciousReason(c))
    );
    const flaggedIds = new Set(flagged.map((c) => c.id));
    const pendingCrops = allCrops.filter((c) => c.approvalStatus === "pending" && !flaggedIds.has(c.id));
    const activeApprovedCrops = allCrops.filter((c) => c.approvalStatus === "approved" && !flaggedIds.has(c.id));
    const marketInfo = Store.getMarketInfo();

    let title = t("adminTitle");
    if (!pendingFarmers.length && !flagged.length && !pendingCrops.length) {
      title = t("cleanerMarket");
    }

    function farmerCard(f) {
      const crops = Store.cropsByFarmer(f.id);
      const pending = f.verificationStatus === "pending";
      const regDate = f.createdAt ? String(f.createdAt).slice(0, 10) : "";
      return `
        <div class="card ${pending ? "" : "sage"}" style="margin-bottom:12px">
          <div class="status">${pending ? t("pendingVerification") : statusLabel(f.verificationStatus)}</div>
          <h2>${escapeHtml(f.name)}</h2>
          <p class="tiny">${escapeHtml(f.location || f.village || "")}${f.state ? ", " + escapeHtml(f.state) : ""} · +91 ${escapeHtml(f.phone)}</p>
          <p class="tiny">${t("preferredLang")}: ${escapeHtml(I18n.langName(f.preferredLanguage || "en", lang()))}${f.fruitsFarmerId ? " · FRUITS: " + escapeHtml(f.fruitsFarmerId) : ""}${regDate ? " · " + t("registeredOn") + ": " + regDate : ""}</p>
          ${
            crops.length
              ? `<div style="margin:10px 0">
                  <div class="tiny" style="font-weight:700">${t("submittedCrop")}:</div>
                  ${crops
                    .map(
                      (crop) =>
                        `<div class="tiny">• <strong>${escapeHtml(crop.cropName)}</strong> · ${I18n.formatPrice(lang(), crop.price, crop.unit)} · ${formatQty(crop)} (${statusLabel(crop.approvalStatus)})</div>`
                    )
                    .join("")}
                </div>`
              : ""
          }
          ${
            pending
              ? `<div class="btn-row" style="margin-top:10px">
                  <button type="button" class="btn" style="flex:1" data-action="approve-farmer" data-id="${f.id}">${t("approveFarmer")}</button>
                  <button type="button" class="btn-outline" style="flex:1" data-action="reject-farmer" data-id="${f.id}">${t("rejectFarmer")}</button>
                </div>`
              : `<div class="tiny" style="margin-top:8px">✓ ${t("reviewComplete")}</div>`
          }
        </div>`;
    }

    function flagCard(c) {
      const farmer = farmerOf(c);
      const reason = Store.suspiciousReason(c) || "invalid_price";
      return `
        <div class="card amber" style="margin-bottom:12px">
          <div class="status">${suspiciousLabel(reason)}</div>
          <h3>${escapeHtml(c.cropName || t("missingInfoReason"))}</h3>
          <p>${I18n.formatPrice(lang(), c.price || 0, c.unit)} · ${formatQty(c)}</p>
          <p class="tiny">${escapeHtml(farmer ? farmer.name : "")} · ${escapeHtml(c.location || "")}</p>
          <button type="button" class="btn-outline block" style="margin-top:10px" data-action="remove-flagged" data-id="${c.id}">${t("removeIncorrect")}</button>
        </div>`;
    }

    return layout(
      `
      <p class="kicker">${t("adminKicker")}</p>
      <h1>${title}</h1>
      <p class="lede">${t("adminLede")}</p>
      <div class="three" style="margin:16px 0">
        <div class="stat"><b>${st.farmers}</b>${t("totalFarmers")}</div>
        <div class="stat"><b>${st.pendingFarmers}</b>${t("pendingFarmers")}</div>
        <div class="stat"><b>${st.approvedFarmers}</b>${t("approvedFarmers")}</div>
      </div>
      <div class="three" style="margin-bottom:16px">
        <div class="stat"><b>${st.listings}</b>${t("totalListings")}</div>
        <div class="stat"><b>${st.pendingListings}</b>${t("pendingListings")}</div>
        <div class="stat"><b>${st.flaggedListings}</b>${t("flaggedListings")}</div>
      </div>
      <div class="card sage" style="margin-bottom:16px">
        <h3>${t("trustCard")}</h3>
        <p>${t("trustBody")}</p>
      </div>
      <div class="split">
        <div>
          <h3 style="margin-bottom:10px">${t("farmerVerification")}</h3>
          ${
            pendingFarmers.length
              ? pendingFarmers.map(farmerCard).join("")
              : `<div class="card" style="margin-bottom:12px">${t("noWaiting")}</div>`
          }
          <h4 style="margin:18px 0 10px" class="muted">${t("approvedFarmersList")} (${reviewedFarmers.length})</h4>
          ${reviewedFarmers.map(farmerCard).join("")}
        </div>
        <div>
          <h3 style="margin-bottom:10px">${t("listingModeration")}</h3>
          ${flagged.map(flagCard).join("")}
          ${pendingCrops
            .map((c) => {
              const f = farmerOf(c);
              const farmerVerified = f && f.verificationStatus === "verified";
              return `<div class="card" style="margin-bottom:12px">
                <div class="status">${t("pending")}</div>
                <h3>${escapeHtml(c.cropName)}</h3>
                <p>${I18n.formatPrice(lang(), c.price, c.unit)} · ${formatQty(c)}</p>
                <p class="tiny">${escapeHtml(f ? f.name : "")} (${f ? statusLabel(f.verificationStatus) : ""}) · ${escapeHtml(c.location)}</p>
                ${
                  !farmerVerified
                    ? `<p class="tiny" style="color:var(--amber-ink);margin-top:6px">${t("verifyFarmerFirst")}</p>`
                    : ""
                }
                <div class="btn-row" style="margin-top:10px">
                  <button type="button" class="btn" style="flex:1" data-action="approve-crop" data-id="${c.id}" ${!farmerVerified ? "disabled" : ""}>${t("approveListing")}</button>
                  <button type="button" class="btn-outline" style="flex:1" data-action="reject-crop" data-id="${c.id}">${t("rejectListing")}</button>
                </div>
              </div>`;
            })
            .join("")}
          ${
            !flagged.length && !pendingCrops.length
              ? `<div class="card" style="margin-bottom:12px"><p>${t("noFlaggedOrPending")}</p></div>`
              : ""
          }
          <h4 style="margin:18px 0 10px" class="muted">${t("allListings")} (${activeApprovedCrops.length})</h4>
          ${activeApprovedCrops
            .map((c) => {
              const f = farmerOf(c);
              return `<div class="card soft" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:12px">
                <div>
                  <strong>${escapeHtml(c.cropName)}</strong> · ${I18n.formatPrice(lang(), c.price, c.unit)}
                  <div class="tiny">${escapeHtml(f ? f.name : "")} · ${escapeHtml(c.location)}</div>
                </div>
                <button type="button" class="btn-outline" style="padding:8px 14px" data-action="remove-active-crop" data-id="${c.id}">${t("remove")}</button>
              </div>`;
            })
            .join("")}
          <h4 style="margin:22px 0 10px" class="muted">${t("marketSettings")}</h4>
          <form class="card" data-form="market-info">
            <label>${t("marketRegion")}</label>
            <input name="region" value="${escapeHtml(marketInfo.region || "Bengaluru Rural")}" required>
            <label>${t("distance")} (${t("unitKm")})</label>
            <input name="radiusKm" type="number" min="1" max="100" value="${Number(marketInfo.radiusKm || 10)}" required>
            <label>${t("marketNotice")}</label>
            <textarea name="notice">${escapeHtml(marketInfo.notice || "")}</textarea>
            <button class="btn block" style="margin-top:14px" type="submit">${t("saveMarketInfo")}</button>
          </form>
        </div>
      </div>
      <p class="tiny" style="margin-top:12px">${t("adminDemoNote")}</p>`,
      { active: "admin", mobile: "admin" }
    );
  }

  /* ---------- actions ---------- */
  function validPhone(phone) {
    const d = String(phone || "").replace(/\D/g, "");
    const ten = d.startsWith("91") && d.length > 10 ? d.slice(-10) : d;
    return /^[6-9]\d{9}$/.test(ten);
  }

  function normalizePhone(phone) {
    const d = String(phone || "").replace(/\D/g, "");
    return d.length > 10 ? d.slice(-10) : d;
  }

  function showErr(id, msg) {
    const el = document.getElementById(id);
    if (el) {
      el.hidden = false;
      el.textContent = msg;
    }
  }

  function clearErr(id) {
    const el = document.getElementById(id);
    if (el) {
      el.hidden = true;
      el.textContent = "";
    }
  }

  function loginUser(user) {
    Store.setSession({ role: user.role, userId: user.id });
    if (user.role === "farmer") go("#/farmer");
    else if (user.role === "admin") go("#/admin");
    else go("#/market");
  }

  function compressImage(file) {
    return new Promise((resolve) => {
      if (!file) return resolve("");
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 800;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          try {
            resolve(canvas.toDataURL("image/jpeg", 0.78));
          } catch (e) {
            resolve(reader.result);
          }
        };
        img.onerror = () => resolve(reader.result);
        img.src = reader.result;
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  async function handleForm(form) {
    const type = form.getAttribute("data-form");
    const data = new FormData(form);
    const get = (k) => String(data.get(k) || "").trim();

    if (type === "search") {
      const f = Store.getFilters();
      f.q = get("q");
      Store.setFilters(f);
      go("#/results");
      return;
    }
    if (type === "filters") {
      Store.setFilters({
        q: get("q"),
        category: get("category") || "all",
        location: get("location") || "all",
        distance: Number(get("distance") || 50),
        priceMin: 0,
        priceMax: Number(get("priceMax") || 200),
        availableOnly: form.querySelector('[name="availableOnly"]').checked,
      });
      go("#/results");
      return;
    }
    if (type === "farmer-register") {
      clearErr("farmerRegErr");
      const name = get("name");
      const rawPhone = get("phone");
      const village = get("village");
      const district = get("district");
      const state = get("state");
      if (!name || !village || !district || !state) {
        return showErr("farmerRegErr", t("required"));
      }
      if (!validPhone(rawPhone)) {
        return showErr("farmerRegErr", t("invalidPhone"));
      }
      const phone = normalizePhone(rawPhone);
      const loc = village.toLowerCase().includes(district.toLowerCase())
        ? village
        : `${village}, ${district}`;
      const user = {
        id: Store.uid("farmer"),
        name,
        phone,
        role: "farmer",
        village,
        district,
        state,
        location: loc,
        preferredLanguage: get("preferredLanguage") || "kn",
        verificationStatus: "pending",
        fruitsFarmerId: get("fruitsFarmerId").toUpperCase(),
        createdAt: new Date().toISOString(),
      };
      Store.upsertUser(user);
      Store.setPendingAuth(null);
      loginUser(user);
      return;
    }
    if (type === "fruits") {
      clearErr("fruitsErr");
      const id = get("fruitsId");
      if (!id || id.length < 4) {
        return showErr("fruitsErr", t("invalidFruits"));
      }
      const farmer = Store.farmerByFruits(id);
      Store.setPendingAuth({
        type: "fruits",
        fruitsId: id.toUpperCase(),
        userId: farmer ? farmer.id : "",
      });
      go("#/login/farmer/fruits/verify");
      return;
    }
    if (type === "send-otp") {
      clearErr("phoneErr");
      const phone = get("phone");
      const role = form.getAttribute("data-role") || "farmer";
      if (!validPhone(phone)) {
        return showErr("phoneErr", t("invalidPhone"));
      }
      Store.setPendingAuth({ type: "otp", phone: normalizePhone(phone), role });
      go("#/otp");
      return;
    }
    if (type === "verify-otp") {
      clearErr("otpErr");
      const otp = get("otp");
      if (otp !== DEMO_OTP) {
        return showErr("otpErr", t("invalidOtp"));
      }
      const pending = Store.getPendingAuth();
      if (!pending) return go("#/");
      const user = Store.userByPhone(pending.phone, pending.role);
      if (!user && pending.role === "farmer") {
        go("#/sell");
        return;
      }
      if (!user && pending.role === "consumer") {
        go("#/register/consumer");
        return;
      }
      Store.setPendingAuth(null);
      loginUser(user);
      return;
    }
    if (type === "consumer-register") {
      clearErr("consumerRegErr");
      const name = get("name");
      const rawPhone = get("phone");
      const location = get("location");
      if (!name || !location) return showErr("consumerRegErr", t("required"));
      if (!validPhone(rawPhone)) return showErr("consumerRegErr", t("invalidPhone"));
      const user = {
        id: Store.uid("consumer"),
        name,
        phone: normalizePhone(rawPhone),
        role: "consumer",
        location,
        preferredLanguage: get("preferredLanguage") || "en",
        createdAt: new Date().toISOString(),
      };
      Store.upsertUser(user);
      Store.setPendingAuth(null);
      loginUser(user);
      return;
    }
    if (type === "consumer-profile") {
      if (!requireRole("consumer")) return;
      clearErr("consumerProfErr");
      const name = get("name");
      const rawPhone = get("phone");
      const location = get("location");
      if (!name || !location) return showErr("consumerProfErr", t("required"));
      if (!validPhone(rawPhone)) return showErr("consumerProfErr", t("invalidPhone"));
      const c = Store.userById(session().userId);
      Object.assign(c, {
        name,
        phone: normalizePhone(rawPhone),
        location,
        preferredLanguage: get("preferredLanguage") || "en",
      });
      Store.upsertUser(c);
      setFlash(t("profileSaved"));
      render();
      return;
    }
    if (type === "admin-login") {
      clearErr("adminErr");
      const u = Store.users().find(
        (x) => x.role === "admin" && x.username === get("username") && x.password === get("password")
      );
      if (!u) {
        return showErr("adminErr", t("unauthorised"));
      }
      loginUser(u);
      return;
    }
    if (type === "add-crop" || type === "edit-crop") {
      if (!requireRole("farmer")) return;
      clearErr("cropErr");
      const cropName = get("cropName");
      const category = get("category");
      const priceVal = Number(get("price"));
      const qtyVal = Number(get("quantity"));
      const availability = get("availability");
      const location = get("location");
      if (!cropName || !location) {
        return showErr("cropErr", t("required"));
      }
      if (Number.isNaN(priceVal) || priceVal <= 0) {
        return showErr("cropErr", t("invalidPrice"));
      }
      if (Number.isNaN(qtyVal) || qtyVal < 0 || (availability === "available" && qtyVal <= 0)) {
        return showErr("cropErr", t("invalidQuantity"));
      }
      const farmer = Store.userById(session().userId);
      const file = form.querySelector('[name="image"]').files[0];
      const existing = type === "edit-crop" ? Store.cropById(form.getAttribute("data-id")) : null;
      const uploaded = await compressImage(file);
      const image = uploaded || (existing ? existing.image : defaultCropImage(cropName, category));
      const unit = get("unit") || "kg";
      const note = get("harvestNote") || t("dailyPickup");
      const crop = {
        id: existing ? existing.id : Store.uid("crop"),
        farmerId: farmer.id,
        cropName,
        category,
        price: priceVal,
        unit,
        quantity: qtyVal,
        quantityUnit: unit === "bunch" ? "bunches" : "kg",
        availability,
        location,
        distanceKm: existing ? existing.distanceKm : 4,
        description: note,
        harvestNote: note,
        image,
        approvalStatus: "pending",
        flagged: false,
        createdAt: existing ? existing.createdAt : new Date().toISOString(),
      };
      Store.upsertCrop(crop);
      go(type === "edit-crop" ? "#/farmer/saved/" + crop.id : "#/farmer/submitted");
      return;
    }
    if (type === "farmer-profile") {
      if (!requireRole("farmer")) return;
      clearErr("profileErr");
      const name = get("name");
      const rawPhone = get("phone");
      const village = get("village");
      const district = get("district");
      const state = get("state");
      if (!name || !village || !district || !state) {
        return showErr("profileErr", t("required"));
      }
      if (!validPhone(rawPhone)) {
        return showErr("profileErr", t("invalidPhone"));
      }
      const f = Store.userById(session().userId);
      const loc = village.toLowerCase().includes(district.toLowerCase())
        ? village
        : `${village}, ${district}`;
      Object.assign(f, {
        name,
        phone: normalizePhone(rawPhone),
        village,
        district,
        state,
        location: loc,
        fruitsFarmerId: get("fruitsFarmerId").toUpperCase(),
        preferredLanguage: get("preferredLanguage"),
      });
      Store.upsertUser(f);
      setFlash(t("profileSaved"));
      go("#/farmer");
      return;
    }
    if (type === "market-info") {
      if (!requireRole("admin")) return;
      Store.setMarketInfo({
        region: get("region") || "Bengaluru Rural",
        radiusKm: Number(get("radiusKm") || 10),
        notice: get("notice"),
      });
      setFlash(t("marketInfoSaved"));
      render();
    }
  }

  function onClick(e) {
    const langBtn = e.target.closest("[data-action]");
    if (!langBtn) {
      if (!e.target.closest(".lang-wrap")) {
        const m = document.getElementById("langMenu");
        if (m) m.classList.remove("open");
      }
      if (!e.target.closest(".profile-wrap")) {
        const p = document.getElementById("profileMenu");
        if (p) p.classList.remove("open");
      }
      return;
    }
    const action = langBtn.getAttribute("data-action");
    if (action === "toggle-lang") {
      const m = document.getElementById("langMenu");
      const p = document.getElementById("profileMenu");
      if (p) p.classList.remove("open");
      if (m) m.classList.toggle("open");
      return;
    }
    if (action === "toggle-profile") {
      const p = document.getElementById("profileMenu");
      const m = document.getElementById("langMenu");
      if (m) m.classList.remove("open");
      if (p) p.classList.toggle("open");
      return;
    }
    if (action === "toggle-theme") {
      Store.setTheme(Store.getTheme() === "dark" ? "light" : "dark");
      render();
      return;
    }
    if (action === "set-lang" || action === "pick-lang") {
      Store.setLang(langBtn.getAttribute("data-lang"));
      if (action === "pick-lang") {
        languageChosenThisLoad = true;
        go("#/");
      }
      else render();
      return;
    }
    if (action === "reset-demo") {
      Store.reset();
      go("#/");
      return;
    }
    if (action === "logout") {
      Store.setSession(null);
      setFlash(t("loggedOut"));
      go("#/");
      return;
    }
    if (action === "set-cat") {
      const f = Store.getFilters();
      f.category = langBtn.getAttribute("data-cat");
      Store.setFilters(f);
      render();
      return;
    }
    if (action === "toggle-avail") {
      const f = Store.getFilters();
      f.availableOnly = !f.availableOnly;
      Store.setFilters(f);
      render();
      return;
    }
    if (action === "reset-filters") {
      Store.setFilters({
        q: "",
        category: "all",
        location: "all",
        distance: 50,
        priceMin: 0,
        priceMax: 200,
        availableOnly: false,
      });
      render();
      return;
    }
    if (action === "finish-fruits") {
      const pending = Store.getPendingAuth();
      if (!pending) return go("#/login/farmer/fruits");
      let farmer = pending.userId ? Store.userById(pending.userId) : Store.farmerByFruits(pending.fruitsId);
      if (!farmer) {
        farmer = {
          id: Store.uid("farmer"),
          name: "Demo FRUITS Farmer",
          phone: "9000090000",
          role: "farmer",
          village: "Hesaraghatta",
          district: "Bengaluru Rural",
          state: "Karnataka",
          location: "Hesaraghatta, Bengaluru Rural",
          preferredLanguage: lang(),
          verificationStatus: "pending",
          fruitsFarmerId: pending.fruitsId,
          createdAt: new Date().toISOString(),
        };
        Store.upsertUser(farmer);
      }
      Store.setPendingAuth(null);
      loginUser(farmer);
      return;
    }
    if (action === "confirm-remove") {
      if (!requireRole("farmer")) return;
      const c = Store.cropById(langBtn.getAttribute("data-id"));
      const name = c ? c.cropName : "";
      if (c && c.farmerId === session().userId) {
        Store.removeCrop(c.id);
      }
      go("#/farmer/removed" + (name ? "?name=" + encodeURIComponent(name) : ""));
      return;
    }
    if (action === "approve-farmer" || action === "verify-farmer") {
      if (!requireRole("admin")) return;
      const f = Store.userById(langBtn.getAttribute("data-id"));
      if (f) {
        f.verificationStatus = "verified";
        Store.upsertUser(f);
        setFlash(t("farmerApprovedMsg"));
      }
      render();
      return;
    }
    if (action === "reject-farmer") {
      if (!requireRole("admin")) return;
      const f = Store.userById(langBtn.getAttribute("data-id"));
      if (f) {
        f.verificationStatus = "rejected";
        Store.upsertUser(f);
        setFlash(t("farmerRejectedMsg"));
      }
      render();
      return;
    }
    if (action === "approve-crop") {
      if (!requireRole("admin")) return;
      const c = Store.cropById(langBtn.getAttribute("data-id"));
      if (c) {
        const f = farmerOf(c);
        if (!f || f.verificationStatus !== "verified") {
          setFlash(t("verifyFarmerFirst"));
          render();
          return;
        }
        c.approvalStatus = "approved";
        c.flagged = false;
        Store.upsertCrop(c);
        setFlash(t("listingApprovedMsg"));
      }
      render();
      return;
    }
    if (action === "reject-crop" || action === "remove-flagged" || action === "remove-active-crop") {
      if (!requireRole("admin")) return;
      Store.removeCrop(langBtn.getAttribute("data-id"));
      setFlash(t("listingRemovedMsg"));
      render();
      return;
    }
  }

  function onChange(e) {
    const sel = e.target.closest("[data-filter]");
    if (!sel) return;
    const key = sel.getAttribute("data-filter");
    const f = Store.getFilters();
    f[key] = key === "priceMax" ? Number(sel.value) : sel.value;
    Store.setFilters(f);
    render();
  }

  function render() {
    const theme = Store.getTheme();
    document.documentElement.dataset.theme = theme;
    if (!languageChosenThisLoad) {
      app.innerHTML = pageLanguage();
      return;
    }
    document.documentElement.lang = lang() === "kn" ? "kn" : lang() === "hi" ? "hi" : "en";
    const { parts, params } = parseHash();
    const a = parts[0] || "";
    const b = parts[1] || "";
    const c = parts[2] || "";
    if (["market", "filters", "results", "crop", "contact"].includes(a) && !session()) {
      go("#/login/consumer/mobile");
      return;
    }
    let html = "";
    if (!a) html = pageHome();
    else if (a === "language") html = pageLanguage();
    else if (a === "market") html = pageMarket();
    else if (a === "filters") html = pageFilters();
    else if (a === "results") html = pageResults();
    else if (a === "crop") html = pageCrop(b);
    else if (a === "contact") html = pageContact(b, params.crop);
    else if (a === "role" || (a === "login" && !b)) html = pageLoginHub();
    else if (a === "sell") html = pageSell();
    else if (a === "otp") html = pageOtp();
    else if (a === "register" && b === "consumer") html = pageConsumerRegister();
    else if (a === "consumer" && b === "profile") html = pageConsumerProfile();
    else if (a === "admin" && b === "profile") html = pageAdminProfile();
    else if (a === "login" && b === "admin") html = pageAdminLogin();
    else if (a === "login" && b === "consumer" && c === "mobile") html = pageMobileLogin("consumer");
    else if (a === "login" && b === "consumer") html = pageConsumerLogin();
    else if (a === "login" && b === "farmer" && c === "fruits" && parts[3] === "verify")
      html = pageFruitsVerify();
    else if (a === "login" && b === "farmer" && c === "fruits") html = pageFruits();
    else if (a === "login" && b === "farmer" && c === "mobile") html = pageMobileLogin("farmer");
    else if (a === "login" && b === "farmer") html = pageFarmerLogin();
    else if (a === "farmer" && b === "add") html = pageAddCrop();
    else if (a === "farmer" && b === "submitted") html = pageSubmitted();
    else if (a === "farmer" && b === "edit") html = pageEditCrop(c);
    else if (a === "farmer" && b === "saved") html = pageSaved(c);
    else if (a === "farmer" && b === "remove") html = pageRemove(c);
    else if (a === "farmer" && b === "removed") html = pageRemoved(params.name);
    else if (a === "farmer" && b === "profile") html = pageFarmerProfile();
    else if (a === "farmer") html = pageFarmerDash();
    else if (a === "admin") html = pageAdmin();
    else html = pageHome();
    if (html) app.innerHTML = html;
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("submit", (e) => {
    const form = e.target.closest("form[data-form]");
    if (!form) return;
    e.preventDefault();
    handleForm(form);
  });
  window.addEventListener("hashchange", render);
  Store.getDb();
  render();
})();
