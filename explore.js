(() => {
  "use strict";

  const byId = id => document.getElementById(id);
  const placeFilter = byId("event-place");
  const periodFilter = byId("event-period");
  const topicFilter = byId("event-topic");
  const axisFilter = byId("event-axis"), precisionFilter = byId("event-precision");
  const from = byId("event-from"), to = byId("event-to");
  const filterPairs = [["place", placeFilter], ["period", periodFilter], ["topic", topicFilter], ["axis",axisFilter], ["precision",precisionFilter], ["from",from], ["to",to]];
  const filterControls = filterPairs.map(([,field])=>field);
  const status = byId("timeline-status");
  const showMap = byId("show-map");
  const fitMap = byId("fit-map");
  const mapStatus = byId("map-status");
  const mapElement = byId("archive-map");
  const places = new Map([...document.querySelectorAll("[data-place]")].map(chip => {
    const name = chip.querySelector("a").textContent;
    return [chip.dataset.place, {
      name, chip, point: chip.dataset.lat ? [Number(chip.dataset.lat), Number(chip.dataset.lon)] : null,
      area: chip.dataset.area,
      radius: Number(chip.dataset.radius),
      link: chip.querySelector("a").getAttribute("href"),
    }];
  }));
  const events = [...document.querySelectorAll(".event")];
  const points = [...places.values()].filter(p => p.point && p.area !== "far").map(place => place.point);
  const home = places.get("homs").point;
  const nearby = byId("nearby-map");
  const input = byId("place-name");
  const area = byId("place-area");
  const initial = history.state?.atlas;
  const fmt = new Intl.NumberFormat("ar");
  let map;
  let layerControl;
  const baseLayers = new Map();
  let selectedMarkers = [];

  function setSelection() {
    const ids = new URLSearchParams();
    for (const [name, filter] of filterPairs) {
      if (filter.value) ids.set(name, filter.value);
    }
    const url = new URL(location.href);
    if (ids.size || !url.hash.startsWith("#event-")) url.hash = ids.toString();
    const center = map?.getCenter();
    const atlas = {
      text: input.value, area: area.value, center: center && [center.lat, center.lng], zoom: map?.getZoom(),
      baseLayers: Object.fromEntries([...baseLayers].map(([id, layer]) => [id, map.hasLayer(layer)])),
    };
    history.replaceState({atlas}, "", url);
  }

  function filterEvents({ focus = false } = {}) {
    let count = 0;
    for (const event of events) {
      const eventPlaces = event.dataset.places.split(" ").filter(Boolean);
      const matchesPlace = !placeFilter.value || (placeFilter.value === "regional"
        ? !eventPlaces.length : eventPlaces.includes(placeFilter.value));
      const matches = matchesPlace && (!periodFilter.value || event.dataset.periods.split(" ").includes(periodFilter.value))
        && (!axisFilter.value || event.dataset.axis === axisFilter.value)
        && (!precisionFilter.value || event.dataset.precision === precisionFilter.value)
        && (!topicFilter.value || event.dataset.topic === topicFilter.value)
        && (from.value === "" || Number(event.dataset.end) >= Number(from.value))
        && (to.value === "" || Number(event.dataset.start) <= Number(to.value));
      event.hidden = !matches;
      if (matches) count++;
    }
    for (const [id, place] of places) {
      const active = id === placeFilter.value;
      const button = place.chip.querySelector("[data-select-place]");
      button.setAttribute("aria-pressed", String(active));
      place.chip.classList.toggle("selected", active);
    }
    status.textContent = count ? `عدد الأحداث ${fmt.format(count)}` : "لا توجد أحداث بهذه المرشّحات. جرّب توسيع المكان أو الفترة.";
    setSelection();
    const choice = places.get(placeFilter.value);
    byId("point-note").textContent = choice && !choice.point ? choice.name+" · لا تتوافر إحداثيات موثّقة. تُراجع بطاقة المكان." : "";
    if (map) selectMapPlaces(choice ? [placeFilter.value] : []);
    if (focus) {
      placeFilter.focus({ preventScroll: true });
      byId("timeline-heading").scrollIntoView({ block: "start" });
    }
  }

  function selectPlace(id, focus = false) {
    placeFilter.value = placeFilter.value === id ? "" : id;
    filterEvents({ focus });
  }

  function createPopup(id, place) {
    const popup = document.createElement("div");
    popup.dir = "rtl";
    const heading = document.createElement("strong");
    heading.textContent = place.name;
    const card = document.createElement("a");
    card.href = place.link;
    card.textContent = "بطاقة المكان";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "popup-button";
    button.textContent = "اعرض الأحداث";
    button.addEventListener("click", () => {
      placeFilter.value = id;
      filterEvents({ focus: true });
    });
    button.hidden=!events.some(e=>e.dataset.places.split(" ").includes(id));
    popup.append(heading, document.createElement("br"), card, document.createElement("br"), button);
    return popup;
  }

  async function loadBaseMap(L) {
    const roadKinds = new Set(["trunk", "primary", "secondary"]);
    const layers = [
      { id: "roads", title: "الطرق الحديثة", color: "#a18e6c", weight: 2, matches: feature => roadKinds.has(feature.properties.kind) },
      { id: "water", title: "المياه المعاصرة", color: "#2c758e", weight: 3, matches: feature => ["river", "canal"].includes(feature.properties.kind) },
    ];
    try {
      const response = await fetch("assets/homs-basemap.geojson");
      if (!response.ok) throw new Error("Map data unavailable");
      const collection = await response.json();
      for (const { id, title, color, weight, matches } of layers) {
        const layer = L.geoJSON(collection, {
          interactive: false,
          filter: matches,
          style: { color, weight, opacity: 0.85 },
        });
        baseLayers.set(id, layer);
        layerControl.addOverlay(layer, title);
        if (initial?.baseLayers?.[id] !== false) layer.addTo(map);
      }
      setSelection();
    } catch {
      mapStatus.hidden = false;
      mapStatus.textContent = "تعذّر تحميل طبقات الطرق والمياه. تتاح علامات الأرشيف وبطاقات الأماكن.";
    }
  }

  function initializeMap() {
    if (map) return true;
    if (!window.L) {
      mapStatus.hidden = false;
      mapStatus.textContent = "تعذّر تشغيل الخريطة. تظل بطاقات الأماكن والخط الزمني متاحة أدناه.";
      return false;
    }
    const L = window.L;
    mapElement.hidden = false;
    fitMap.hidden = nearby.hidden = false;
    showMap.hidden = true;
    map = L.map(mapElement, { scrollWheelZoom: false, zoomControl: false });
    L.control.zoom({ zoomInTitle: "تكبير الخريطة", zoomOutTitle: "تصغير الخريطة", position: "topleft" }).addTo(map);
    map.setView(home, 14);
    L.control.scale({imperial:false, position:"bottomright"}).addTo(map);
    map.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright">© مساهمو OpenStreetMap</a> · مراجع المواضع في بطاقاتها');
    const groups = new Map();
    for (const [id, place] of places) {
      if (!place.point) continue;
      const icon = L.divIcon({ className: "archive-map-pin", iconSize: [24, 24], iconAnchor: [12, 12] });
      if (place.radius) {
        L.circle(place.point, { radius: place.radius, color: "#934a20", fillOpacity: 0.17, dashArray: "5 5", interactive: false }).addTo(map);
      }
      place.marker = L.marker(place.point, { icon, title: place.name, alt: place.name })
        .bindTooltip(place.name, { direction: "top" }).bindPopup(createPopup(id, place));
      const label = place.chip.dataset.kind || "المواضع";
      if (!groups.has(label)) groups.set(label, L.layerGroup().addTo(map));
      groups.get(label).addLayer(place.marker);
      place.marker.on("click", () => {
        placeFilter.value = id;
        filterEvents();
      });
    }
    layerControl = L.control.layers({}, Object.fromEntries(groups), {collapsed:false, position:"topright"}).addTo(map);
    map.on("overlayadd overlayremove", setSelection);
    map.on("moveend",setSelection);
    if (places.has(placeFilter.value)) selectMapPlaces([placeFilter.value]);
    setSelection();
    void loadBaseMap(L);
    return true;
  }

  function selectMapPlaces(ids) {
    for (const marker of selectedMarkers) marker.getElement()?.classList.remove("selected-pin");
    for (const [id,p] of places) {
      if (p.area !== "far" || !p.marker) continue;
      if (ids.includes(id)) p.marker.addTo(map);
      else p.marker.remove();
    }
    const matches = ids.map(id => places.get(id)).filter(p=>p?.marker);
    selectedMarkers = matches.map(place => place.marker);
    for (const marker of selectedMarkers) marker.getElement()?.classList.add("selected-pin");
    if (matches.length === 1) map.setView(matches[0].point,matches[0].area === "far" ? 11 : 15,{animate:false});
    else if (matches.length > 1) map.fitBounds(matches.map(place => place.point), { padding: [40, 40], maxZoom: 14 });
  }

  byId("map-choices").hidden = false;
  byId("timeline-filters").hidden = false;
  status.hidden = false;
  const reset = byId("reset-timeline");
  reset.hidden = false;
  reset.onclick = () => {
    for (const f of filterControls) f.value="";
    history.replaceState(history.state,"",location.pathname+location.search);
    map?.closePopup();
    if (map) map.setView(home,14,{animate:false});
    filterEvents({focus:true});
  };
  for (const [id, place] of places) {
    const locate = place.chip.querySelector(".locate");
    if (locate) {
      locate.hidden = false;
      locate.onclick = () => {
        placeFilter.value = id;
        filterEvents();
        if (!initializeMap()) return;
        place.marker.openPopup();
        mapElement.focus({preventScroll:true});
        mapElement.scrollIntoView({block:"center"});
      };
    }
    const button = place.chip.querySelector("[data-select-place]");
    if (!events.some(e=>e.dataset.places.split(" ").includes(id))) continue;
    button.hidden = false;
    button.addEventListener("click", () => selectPlace(id, true));
  }
  for (const event of events) {
    const button = event.querySelector(".map-event");
    if (!button) continue;
    button.hidden = false;
    button.addEventListener("click", () => {
      if (!initializeMap()) return;
      selectMapPlaces(event.dataset.places.split(" "));
      mapElement.focus({ preventScroll: true });
      mapElement.scrollIntoView({ block: "center" });
    });
  }
  for (const filter of filterControls) filter.addEventListener("change", () => filterEvents());
  showMap.addEventListener("click", () => { if (initializeMap()) mapElement.focus(); });
  fitMap.addEventListener("click", () => {
    placeFilter.value = "";
    map.closePopup();
    map.setView(home,14,{animate:false});
    filterEvents();
  });
  nearby.onclick = () => {
    placeFilter.value = "";
    map.closePopup();
    map.fitBounds(points, {padding:[35,35]});
    filterEvents();
  };
  function filterDirectory() {
    const clean = s=>s.toLowerCase().replace(/[\u064b-\u065f\u0640]/g,"").replace(/[أإآ]/g,"ا").trim();
    let n = 0;
    for (const place of places.values()) {
      const matchesArea = !area.value || (area.value==="unknown" ? !place.point : place.area===area.value);
      place.chip.hidden = !matchesArea || !clean(place.name+" "+place.chip.dataset.search).includes(clean(input.value));
      if (!place.chip.hidden) n++;
    }
    byId("place-count").textContent = n ? "المواضع · "+fmt.format(n) : "لا توجد مواضع مطابقة";
    setSelection();
  }
  byId("place-tools").hidden = false;
  input.oninput = area.onchange = filterDirectory;

  const params = new URLSearchParams(location.hash.slice(1));
  for (const [name, filter] of filterPairs) {
    const value = params.get(name);
    if (value !== null && (filter.options ? [...filter.options].some(option => option.value === value) : /^-?\d{1,5}$/.test(value))) filter.value = value;
  }
  input.value=initial?.text||"";
  area.value=initial?.area||"";
  filterEvents();
  filterDirectory();
  if (initial?.center && initializeMap()) map.setView(initial.center,initial.zoom,{animate:false});
})();
