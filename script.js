/* =========================
      FILE: script.js
========================= */

const unsplashAccessKey = "HHnEMTLXS9HUSBStzT9Lidb2ucyjlt86j8G_v3uNBxc"; // Replace with your Unsplash API access key
const gallery = document.getElementById("gallery");
const filterButtons = document.querySelectorAll(".filter-btn");
const searchInput = document.getElementById("searchInput");

const lightbox = document.querySelector(".lightbox");
const lightboxImg = document.querySelector(".lightbox-img");
const closeBtn = document.querySelector(".close");
const nextBtn = document.querySelector(".next");
const prevBtn = document.querySelector(".prev");

let currentImage = 0;
let cardElements = [];
let imageElements = [];

const categories = [
    { name: "nature", query: "nature" },
    { name: "travel", query: "travel" },
    { name: "food", query: "food" },
    { name: "art", query: "art" }
];

async function fetchPhotos() {
    if (!unsplashAccessKey || unsplashAccessKey === "YOUR_ACCESS_KEY_HERE") {
        gallery.innerHTML = "<p class='error'>Please configure your Unsplash API key in script.js.</p>";
        return;
    }

    gallery.innerHTML = "";

    try {
        // Request more images per category to populate a larger initial gallery (15*4 = 60 images)
        const perCategory = 15;
        const requests = categories.map(category => {
            const url = `https://api.unsplash.com/photos/random?query=${encodeURIComponent(category.query)}&count=${perCategory}`;
            return fetch(url, {
                headers: {
                    Authorization: `Client-ID ${unsplashAccessKey}`
                }
            })
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`Unsplash request failed: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => data.map(photo => createCard(photo, category.name)));
        });

        const results = await Promise.all(requests);
        const cards = results.flat();

        if (cards.length === 0) {
            gallery.innerHTML = "<p class='error'>No photos available from Unsplash.</p>";
            return;
        }

        cards.forEach(card => gallery.appendChild(card));
        initializeGallery();
    } catch (error) {
        console.error(error);
        gallery.innerHTML = "<p class='error'>Unable to load photos from Unsplash. Check your API key and network connection.</p>";
    }
}

// Search Unsplash directly when local metadata has no matches for the query
async function searchUnsplash(query) {
    if (!query) return;
    if (!unsplashAccessKey || unsplashAccessKey === "YOUR_ACCESS_KEY_HERE") return;

    gallery.innerHTML = "";

    try {
        const perPage = 30;
        const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${perPage}`;
        const res = await fetch(url, { headers: { Authorization: `Client-ID ${unsplashAccessKey}` } });
        if (!res.ok) throw new Error(`Search request failed: ${res.status}`);
        const data = await res.json();
        const results = data.results || [];

        if (results.length === 0) {
            gallery.innerHTML = "<p class='error'>No photos found for your search.</p>";
            cardElements = [];
            imageElements = [];
            return;
        }

        const cards = results.map(photo => createCard(photo, "search"));
        cards.forEach(card => gallery.appendChild(card));
        initializeGallery();
    } catch (err) {
        console.error(err);
        gallery.innerHTML = "<p class='error'>Search failed. Try again later.</p>";
    }
}

function createCard(photo, categoryName) {
    const card = document.createElement("div");
    card.className = "card";
    card.dataset.name = categoryName;

    const img = document.createElement("img");
    img.src = photo.urls.regular;
    img.alt = photo.alt_description || photo.description || categoryName;
    img.loading = "lazy";

    const overlay = document.createElement("div");
    overlay.className = "overlay";

    const title = document.createElement("h3");
    title.textContent = photo.alt_description
        ? capitalizeTitle(photo.alt_description)
        : categoryName;

    const button = document.createElement("button");
    button.className = "view-btn";
    button.textContent = "View";

    overlay.appendChild(title);
    overlay.appendChild(button);
    card.appendChild(img);
    card.appendChild(overlay);

    // Build a searchable text blob for better search results (title, description, tags, author)
    const desc = (photo.description || "").trim();
    const alt = (photo.alt_description || "").trim();
    const author = (photo.user && photo.user.name) ? photo.user.name : "";
    const tags = Array.isArray(photo.tags) ? photo.tags.map(t => (t.title || t.source || "")).join(" ") : "";

    const searchText = [title.textContent, alt, desc, tags, author, categoryName].filter(Boolean).join(" ").toLowerCase();
    card.dataset.search = searchText;

    return card;
}

function capitalizeTitle(text) {
    return text
        .split(" ")
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

function initializeGallery() {
    cardElements = document.querySelectorAll(".card");
    imageElements = document.querySelectorAll(".card img");

    imageElements.forEach((img, index) => {
        img.addEventListener("click", () => {
            openLightbox(index);
        });
    });

    const viewButtons = document.querySelectorAll(".view-btn");
    viewButtons.forEach(button => {
        button.addEventListener("click", event => {
            event.stopPropagation();
            const card = button.closest(".card");
            const img = card.querySelector("img");
            const index = Array.from(imageElements).indexOf(img);
            if (index !== -1) {
                openLightbox(index);
            }
        });
    });

    applyFilter();
    applySearch();
}

function openLightbox(index) {
    currentImage = index;
    lightboxImg.src = imageElements[currentImage].src;
    lightbox.style.display = "flex";
}

filterButtons.forEach(button => {
    button.addEventListener("click", () => {
        document.querySelector(".active").classList.remove("active");
        button.classList.add("active");
        applyFilter();
    });
});

function applyFilter() {
    const filter = document.querySelector(".filter-btn.active").dataset.name;
    cardElements.forEach(card => {
        const matchesFilter = filter === "all" || card.dataset.name === filter;
        const matchesSearch = matchesSearchQuery(card);
        card.style.display = matchesFilter && matchesSearch ? "block" : "none";
    });
}

// Debounced search handler: apply search locally, and if no matches fetch from Unsplash
let searchDebounce;
searchInput.addEventListener("keyup", () => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
        const query = (searchInput.value || "").toLowerCase().trim();
        if (!query) {
            // empty query: restore initial gallery
            fetchPhotos();
            return;
        }

        // For any non-empty query, fetch results from Unsplash to ensure comprehensive matches
        searchUnsplash(query);
    }, 400);
});

function applySearch() {
    cardElements.forEach(card => {
        const matchesFilter = document.querySelector(".filter-btn.active").dataset.name === "all" || card.dataset.name === document.querySelector(".filter-btn.active").dataset.name;
        const matchesSearch = matchesSearchQuery(card);
        card.style.display = matchesFilter && matchesSearch ? "block" : "none";
    });
}

function matchesSearchQuery(card) {
    const searchValue = (searchInput.value || "").toLowerCase().trim();
    if (!searchValue) return true;

    // Prefer precomputed searchable dataset, fall back to visible title
    const searchable = (card.dataset && card.dataset.search) ? card.dataset.search : (card.querySelector("h3").innerText || "").toLowerCase();
    return searchable.includes(searchValue);
}

closeBtn.addEventListener("click", () => {
    lightbox.style.display = "none";
});

nextBtn.addEventListener("click", () => {
    currentImage = (currentImage + 1) % imageElements.length;
    lightboxImg.src = imageElements[currentImage].src;
});

prevBtn.addEventListener("click", () => {
    currentImage = (currentImage - 1 + imageElements.length) % imageElements.length;
    lightboxImg.src = imageElements[currentImage].src;
});

fetchPhotos();