// config & state
const API_URL = 'https://pokeapi.co/api/v2/pokemon?limit=151';
let allPokemonData = []; // caching the data so we don't spam the API
let isDarkMode = false;

const typeColors = {
    normal: '#A8A77A', fire: '#EE8130', water: '#6390F0', electric: '#F7D02C',
    grass: '#7AC74C', ice: '#96D9D6', fighting: '#C22E28', poison: '#A33EA1',
    ground: '#E2BF65', flying: '#A98FF3', psychic: '#F95587', bug: '#A6B91A',
    rock: '#B6A136', ghost: '#735797', dragon: '#6F35FC', dark: '#705898',
    steel: '#B7B7CE', fairy: '#D685AD'
};

// DOM elements
const grid = document.getElementById('pokedex-grid');
const searchInput = document.getElementById('search-input');
const typeFilter = document.getElementById('type-filter');
const randomBtn = document.getElementById('random-btn');
const themeToggle = document.getElementById('theme-toggle');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('error-message');
const modal = document.getElementById('pokemon-modal');
const closeModalBtn = document.getElementById('close-modal');

// kickoff
async function init() {
    populateTypeFilter();
    await fetchAllPokemon();
    setupEventListeners();
}

// fetch everything upfront
async function fetchAllPokemon() {
    try {
        const response = await fetch(API_URL);
        const data = await response.json();
        const basicPokemonList = data.results;

        // grab details for all 151 in parallel for instant searching later
        const detailPromises = basicPokemonList.map(pokemon => fetch(pokemon.url).then(res => res.json()));
        allPokemonData = await Promise.all(detailPromises);
        
        loading.classList.add('hidden');
        grid.classList.remove('hidden');
        renderCards(allPokemonData);

    } catch (error) {
        console.error("Failed to fetch data:", error);
        loading.classList.add('hidden');
        errorMessage.classList.remove('hidden');
        errorMessage.innerText = "Error loading database. Please try again.";
    }
}

// build the UI
function renderCards(pokemonArray) {
    grid.innerHTML = '';
    
    if (pokemonArray.length === 0) {
        errorMessage.classList.remove('hidden');
        return;
    }
    
    errorMessage.classList.add('hidden');

    pokemonArray.forEach((pokemon, index) => {
        const card = document.createElement('div');
        card.classList.add('pokemon-card');
        card.style.animationDelay = `${index * 0.03}s`; // stagger the fade-in
        
        const mainType = pokemon.types[0].type.name;
        const color = typeColors[mainType];
        
        // dynamic glow effect on hover based on type
        card.addEventListener('mouseenter', () => card.style.boxShadow = `0 10px 30px ${color}66`);
        card.addEventListener('mouseleave', () => card.style.boxShadow = 'var(--card-shadow)');
        card.addEventListener('click', () => openModal(pokemon));

        // pad ID with zeros (e.g., #001)
        const formattedId = `#${pokemon.id.toString().padStart(3, '0')}`;
        
        const imgSrc = pokemon.sprites.other['official-artwork'].front_default;

        const typesHtml = pokemon.types.map(t => 
            `<span class="type-badge" style="background-color: ${typeColors[t.type.name]}">${t.type.name}</span>`
        ).join('');

        card.innerHTML = `
            <div class="img-container">
                <img src="${imgSrc}" alt="${pokemon.name}" class="pokemon-img" loading="lazy">
            </div>
            <p class="poke-id">${formattedId}</p>
            <h3 class="poke-name">${pokemon.name}</h3>
            <div class="types-container">${typesHtml}</div>
        `;
        
        grid.appendChild(card);
    });
}

function populateTypeFilter() {
    Object.keys(typeColors).forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.innerText = type.charAt(0).toUpperCase() + type.slice(1);
        typeFilter.appendChild(option);
    });
}

// handle modal popup
function openModal(pokemon) {
    document.body.style.overflow = 'hidden'; // lock background scrolling
    
    document.getElementById('modal-img').src = pokemon.sprites.other['official-artwork'].front_default;
    document.getElementById('modal-id').innerText = `#${pokemon.id.toString().padStart(3, '0')}`;
    document.getElementById('modal-name').innerText = pokemon.name;
    
    document.getElementById('modal-types').innerHTML = pokemon.types.map(t => 
        `<span class="type-badge" style="background-color: ${typeColors[t.type.name]}">${t.type.name}</span>`
    ).join('');

    // convert decimetres/hectograms to standard m/kg
    document.getElementById('modal-height').innerText = `${pokemon.height / 10} m`;
    document.getElementById('modal-weight').innerText = `${pokemon.weight / 10} kg`;

    document.getElementById('modal-abilities').innerHTML = pokemon.abilities.map(a => 
        `<span class="ability">${a.ability.name.replace('-', ' ')}</span>`
    ).join('');

    const statsContainer = document.getElementById('modal-stats');
    statsContainer.innerHTML = '';
    
    // map api stat names to short UI labels
    const statNameMap = {
        'hp': 'HP', 'attack': 'ATK', 'defense': 'DEF',
        'special-attack': 'SpA', 'special-defense': 'SpD', 'speed': 'SPD'
    };

    const mainTypeColor = typeColors[pokemon.types[0].type.name];

    pokemon.stats.forEach(stat => {
        const shortName = statNameMap[stat.stat.name];
        // 255 is roughly the max base stat, use it to calc progress bar width
        const percentage = Math.min((stat.base_stat / 255) * 100, 100);
        
        const row = document.createElement('div');
        row.className = 'stat-row';
        row.innerHTML = `
            <span class="stat-name">${shortName}</span>
            <span class="stat-value">${stat.base_stat}</span>
            <div class="stat-bar-bg">
                <div class="stat-bar-fill" style="background-color: ${mainTypeColor}; width: 0%;"></div>
            </div>
        `;
        statsContainer.appendChild(row);

        // tiny delay so the css transition actually fires
        setTimeout(() => {
            row.querySelector('.stat-bar-fill').style.width = `${percentage}%`;
        }, 50);
    });

    modal.classList.remove('hidden');
}

function closeModal() {
    modal.classList.add('hidden');
    document.body.style.overflow = 'auto'; // unlock scrolling
}

// wiring up events
function setupEventListeners() {
    themeToggle.addEventListener('click', () => {
        isDarkMode = !isDarkMode;
        document.body.classList.toggle('dark-mode');
        themeToggle.innerText = isDarkMode ? '☀️' : '🌙';
    });

    // debounce the search so we don't filter on every single keystroke instantly
    let searchTimeout;
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            filterPokemon();
        }, 300); 
    });

    typeFilter.addEventListener('change', filterPokemon);

    randomBtn.addEventListener('click', () => {
        if (allPokemonData.length > 0) {
            const randomIndex = Math.floor(Math.random() * allPokemonData.length);
            openModal(allPokemonData[randomIndex]);
        }
    });

    closeModalBtn.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(); // close if clicking outside the card
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
    });
}

function filterPokemon() {
    const searchTerm = searchInput.value.toLowerCase().trim();
    const selectedType = typeFilter.value;

    const filtered = allPokemonData.filter(pokemon => {
        const matchesNameOrId = pokemon.name.includes(searchTerm) || pokemon.id.toString() === searchTerm;
        const matchesType = selectedType === 'all' || pokemon.types.some(t => t.type.name === selectedType);
        return matchesNameOrId && matchesType;
    });

    renderCards(filtered);
}

// start everything up
init();