const posts = [
    {
        title: "Building a RAG for The Apothecary Diaries Jinkan API data with Ollama, FAISS, and Dash",
        excerpt: `
            <p>For this experiment, I built a small Retrieval-Augmented Generation (RAG) app around The Apothecary Diaries data without relying on paid APIs or cloud services, keeping the ingestion, vector search, language model, and web interface running right on my machine.</p>

            <div class='post-image-container'>
                <img src='assets/images/rag-flow.jpeg' alt='Local RAG Architecture Flow'>
                <div class="image-caption">Local RAG pipeline architecture</div>
            </div>

            <h4>Stack and Pipeline</h4>
            <ul>
                <li><strong>Jikan API (with local fallback):</strong> Used in <code class="code-label">ingest.py</code> to pull the anime's synopsis, characters, and reviews, with a local fallback dataset so ingestion could still complete even when requests to the API timed out.</li>
                <li><strong>Chunking & paraphrase-multilingual-MiniLM-L12-v2:</strong> Text from the fetched or fallback documents was split into smaller chunks and turned into vector embeddings locally using <code class="code-label">paraphrase-multilingual-MiniLM-L12-v2</code>.</li>
                <li><strong>FAISS:</strong> Stored the generated embeddings in a local <code class="code-label">faiss_index</code> directory so similarity search could run fast and offline.</li>
                <li><strong>LangChain (retriever with k=4 + prompt):</strong> Wired the retriever to fetch the top <code class="code-label">k=4</code> matching chunks for a user question, format them into a prompt alongside the question, and pass that context to the model.</li>
                <li><strong>Ollama (llama3.2:3b):</strong> Ran locally as the LLM backend in <code class="code-label">app.py</code> to generate answers in Portuguese strictly from the retrieved context instead of calling an external API.</li>
                <li><strong>Plotly Dash:</strong> Provided the web UI (<code class="code-label">app.py</code>) with a text input, submit callback, response box, and a list of retrieved source snippets.</li>
            </ul>

            <h4>Ingestion and Local Index (<code class="code-label">ingest.py</code>)</h4>
            <p>The ingestion script pulls data from Jikan with a local fallback so timeouts do not block index creation, splits text with overlap so context is not cut abruptly at chunk boundaries, and saves the FAISS index locally using <code class="code-label">paraphrase-multilingual-MiniLM-L12-v2</code>.</p>

            <div class="code-window"><span class="code-lang-label">python</span><pre class="code-box"><code><span class="code-line"><span class="code-ln">1</span><span class="tok-kw">from</span> langchain_community.vectorstores <span class="tok-kw">import</span> FAISS</span><span class="code-line"><span class="code-ln">2</span><span class="tok-kw">from</span> langchain_huggingface <span class="tok-kw">import</span> HuggingFaceEmbeddings</span><span class="code-line"><span class="code-ln">3</span><span class="tok-kw">from</span> langchain_text_splitters <span class="tok-kw">import</span> RecursiveCharacterTextSplitter</span><span class="code-line"><span class="code-ln">4</span></span><span class="code-line"><span class="code-ln">5</span>docs <span class="tok-op">=</span> fetch_anime_docs_with_fallback(anime_id<span class="tok-op">=</span><span class="tok-num">20057</span>)</span><span class="code-line"><span class="code-ln">6</span>splitter <span class="tok-op">=</span> RecursiveCharacterTextSplitter(chunk_size<span class="tok-op">=</span><span class="tok-num">700</span>, chunk_overlap<span class="tok-op">=</span><span class="tok-num">120</span>)</span><span class="code-line"><span class="code-ln">7</span>chunks <span class="tok-op">=</span> splitter.split_documents(docs)</span><span class="code-line"><span class="code-ln">8</span></span><span class="code-line"><span class="code-ln">9</span>embeddings <span class="tok-op">=</span> HuggingFaceEmbeddings(model_name<span class="tok-op">=</span><span class="tok-str">"sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"</span>)</span><span class="code-line"><span class="code-ln">10</span>vectorstore <span class="tok-op">=</span> FAISS.from_documents(chunks, embeddings)</span><span class="code-line"><span class="code-ln">11</span>vectorstore.save_local(<span class="tok-str">"faiss_index"</span>)</span></code></pre></div>

            <h4>Retrieval and Grounded Generation (<code class="code-label">app.py</code>)</h4>
            <p>At query time, the retriever fetches the top <code class="code-label">k=4</code> matching chunks and formats only that retrieved context into the prompt before calling <code class="code-label">llama3.2:3b</code> via Ollama with <code class="code-label">temperature=0</code> so responses stay grounded in the indexed text.</p>

            <div class="code-window"><span class="code-lang-label">python</span><pre class="code-box"><code><span class="code-line"><span class="code-ln">1</span><span class="tok-kw">from</span> langchain_core.prompts <span class="tok-kw">import</span> ChatPromptTemplate</span><span class="code-line"><span class="code-ln">2</span><span class="tok-kw">from</span> langchain_ollama <span class="tok-kw">import</span> ChatOllama</span><span class="code-line"><span class="code-ln">3</span></span><span class="code-line"><span class="code-ln">4</span>retriever <span class="tok-op">=</span> vectorstore.as_retriever(search_kwargs<span class="tok-op">=</span>{<span class="tok-str">"k"</span>: <span class="tok-num">4</span>})</span><span class="code-line"><span class="code-ln">5</span>prompt <span class="tok-op">=</span> ChatPromptTemplate.from_template(<span class="tok-str">"..."</span>)</span><span class="code-line"><span class="code-ln">6</span>llm <span class="tok-op">=</span> ChatOllama(model<span class="tok-op">=</span><span class="tok-str">"llama3.2:3b"</span>, temperature<span class="tok-op">=</span><span class="tok-num">0</span>)</span><span class="code-line"><span class="code-ln">7</span></span><span class="code-line"><span class="code-ln">8</span><span class="tok-kw">def</span> <span class="tok-fn">ask</span>(question: <span class="tok-builtin">str</span>):</span><span class="code-line"><span class="code-ln">9</span>    docs <span class="tok-op">=</span> retriever.invoke(question)</span><span class="code-line"><span class="code-ln">10</span>    context <span class="tok-op">=</span> <span class="tok-str">"\\n\\n"</span>.join(d.page_content <span class="tok-kw">for</span> d <span class="tok-kw">in</span> docs)</span><span class="code-line"><span class="code-ln">11</span>    <span class="tok-kw">return</span> llm.invoke(prompt.format_messages(context<span class="tok-op">=</span>context, question<span class="tok-op">=</span>question)).content</span></code></pre></div>

            <h4>Testing Retrieval and Context Grounding</h4>
            <p>Asking who Lakan is shows the local pipeline working as intended when the right context gets retrieved. The <code class="code-label">k=4</code> retriever pulls the matching character chunk, passes it into the prompt, and <code class="code-label">llama3.2:3b</code> summarizes his role and tie to the story based on those snippets rather than making things up.</p>

            <div class='post-image-container'>
                <img src='assets/images/question-1.png' alt='Frontend screenshot asking Who is Lakan?'>
                <div class="image-caption">Querying for Lakan with retrieved context</div>
            </div>

            <p>Asking for the original title of the series highlights how strict context grounding behaves when a specific detail isn't clearly present in the retrieved chunks. Instead of guessing or pulling outside facts freely, the setup reflects what is or isn't backed by the indexed text, which makes it much easier to see where the data or retrieval needs tightening.</p>

            <div class='post-image-container'>
                <img src='assets/images/question-2.png' alt='Frontend screenshot asking for the original title of the series'>
                <div class="image-caption">Context grounding check when a detail is missing from retrieved chunks</div>
            </div>

            <p>Nothing fancy here, just a compact, self-contained local experiment to see how Jikan ingestion, <code class="code-label">paraphrase-multilingual-MiniLM-L12-v2</code>, FAISS, LangChain, <code class="code-label">llama3.2:3b</code> via Ollama, and Dash fit together in practice.</p>
        `,
        image: "",
        repoUrl: "",
        tags: ["Python", "RAG", "FAISS", "LangChain", "Ollama", "Plotly Dash"]
    },
    {
        title: "Transactional Outbox + DLQ in PostgreSQL: Keeping Events Reliable When Things Fail",
        excerpt: `
            <p>When an order is placed in an app, two things usually need to happen: save the order in the database and notify other services (like billing, shipping, or a webhook). Doing those in separate steps is risky. If the app crashes right after saving the order, the event never goes out. If you blindly retry, you might trigger the same action twice.</p>

            <p>I put together this Transactional Outbox + Dead-Letter Queue (DLQ) setup with PostgreSQL, FastAPI, and a small React UI to experiment with these failure scenarios firsthand. It lets me watch how events behave under retries, timeouts, and bad downstream states without having to guess from logs alone.</p>

            <div class='post-image-container'>
                <img src='assets/images/outdl-flow.jpeg' alt='Transactional Outbox and DLQ Flow Diagram'>
            </div>

            <h4>How It Works</h4>
            <ul>
                <li><strong>One transaction for data and event:</strong> When an order is created, <code class="code-label">orders</code> and <code class="code-label">outbox_events</code> are written inside the same database transaction. Either both succeed or neither happens.</li>
                <li><strong>Safe concurrent workers:</strong> A background worker polls <code class="code-label">outbox_events</code> for <code class="code-label">PENDING</code> items using <code class="code-label">FOR UPDATE SKIP LOCKED</code>, so multiple workers can run without grabbing the same row at the same time.</li>
                <li><strong>Exponential backoff on failure:</strong> If a delivery fails, the worker increments <code class="code-label">attempts</code> and pushes <code class="code-label">next_retry_at</code> forward (<code class="code-label">2 ** attempts</code> seconds) before trying again, avoiding extra load on a failing dependency.</li>
                <li><strong>Dead-Letter Queue (DLQ) for stubborn errors:</strong> Once an event hits <code class="code-label">max_attempts</code>, it moves to <code class="code-label">DEAD_LETTER</code> and records <code class="code-label">last_error</code>. Instead of getting lost or looping forever, it waits for inspection and manual requeueing.</li>
            </ul>

            <h4>Watching It in Action and Trade-offs</h4>
            <p>To see what happens without digging through raw logs or running SQL by hand, the UI polls <code class="code-label">/events</code>, lets you tweak the failure rate on the fly, and gives you a button to requeue <code class="code-label">DEAD_LETTER</code> events.</p>
            <p>When things go through, the event finishes as <code class="code-label">COMPLETED</code>:</p>

            <div class='post-image-container'>
                <img src='assets/images/pass.png' alt='COMPLETED event in the React monitor'>
            </div>

            <p>When errors keep happening past the retry limit, it ends up in <code class="code-label">DEAD_LETTER</code> so you can check the error and requeue it later:</p>

            <div class='post-image-container'>
                <img src='assets/images/fail.png' alt='DEAD_LETTER event in the React monitor'>
            </div>

            <p>Keeping this in PostgreSQL with <code class="code-label">FOR UPDATE SKIP LOCKED</code> avoids spinning up a message broker before you actually need one. Once event volume ramps up or polling starts weighing on the database, moving to CDC or a dedicated broker makes more sense, but for small-to-medium apps and testing failure behavior, starting here is plenty.</p>
        `,
        image: "",
        repoUrl: "",
        tags: ["PostgreSQL", "FastAPI", "React"]
    },
    {
        title: "My Gallery of Web Data Visualization Samples Built with D3.js and React",
        excerpt: `
            <p>The first sample is an interactive D3.js motion scatter plot exploring global food productivity versus fertilizer inputs over six decades. Features log-scaled axes, an animated timeline, interactive sidebar filters, and dual chart/table views.</p>
            <p>Press play button, hover over the chart, or search a country to explore 🗺️.</p>

            <div class="post-media-container">
                <div class="desktop-embed">
                    <iframe src="https://lia-dviz.github.io/Cereal-Yield-vs-Fertilizer-Use-Dataviz/" loading="lazy"></iframe>
                </div>
                <div class="mobile-gif">
                    <img src="assets/images/cereal.gif" alt="Cereal Yield vs Fertilizer Use">
                </div>
            </div>

            <div class="post-btn-container">
                <a href="https://lia-dviz.github.io/Cereal-Yield-vs-Fertilizer-Use-Dataviz/" target="_blank" class="post-repo-btn">
                    <i class="fa-brands fa-github"></i> See on Github
                </a>
            </div>

            <hr style="margin: 30px 0; border: none; border-top: 1px solid #eaeaea;">
            <h3>Interactive Data Visualization Gallery</h3>
            <p>I have been building a variety of other interactive data visualizations and web projects, all of which are freely available to explore on my <strong><a href="https://github.com/lia-dviz" target="_blank">data viz gallery</a></strong>.</p>
            <div class="post-three-gifs-container">
                <div class="gif-item">
                    <img src="assets/images/age.gif" alt="GIF 1">
                    <span class="image-caption">Median Age by Region</span>
                </div>
                <div class="gif-item">
                    <img src="assets/images/map.gif" alt="GIF 2">
                    <span class="image-caption">Brazil Trade Flow Map</span>
                </div>
                <div class="gif-item">
                    <img src="assets/images/read.gif" alt="GIF 3">
                    <span class="image-caption">Reading Analytics Dashboard</span>
                </div>
                <div class="gif-item">
                    <img src="assets/images/housing.gif" alt="GIF 4">
                    <span class="image-caption">Global Housing Index</span>
                </div>
                <div class="gif-item">
                    <img src="assets/images/prospects.gif" alt="GIF 5">
                    <span class="image-caption">World Population Prospects</span>
                </div>
                <div class="gif-item">
                    <img src="assets/images/graph.gif" alt="GIF 6">
                    <span class="image-caption">Knowledge Graph</span>
                </div>
            </div>

            <div class="post-btn-container">
                <a href="https://lia-dviz.github.io/data-viz-gallery/" target="_blank" class="post-repo-btn">
                    <i class="fa-solid fa-diagram-project"></i> See on Data Viz Gallery
                </a>
            </div>
        `,
        image: "",
        repoUrl: "",
        tags: ["JavaScript", "D3.js", "React"]
    },
    {
        title: "Python + Rust: Building a RAG Text Chunker",
        excerpt: `
            <p>I tested combining Python and Rust to build a text chunker for RAG pipelines. Slicing massive files in pure Python is painfully slow, so I used PyO3 and Rayon to let Rust handle all the heavy string processing across all CPU cores while Python takes care of the high-level setup.</p>

            <p>To test it out, I used Shakespeare text just to have a giant file to work with. Obviously, you wouldn't feed Shakespeare to a real-world company chatbot, but it's great for stress-testing performance. In a real project, you'd swap that out for actual heavy documents, company wikis, or server logs that need to get prepped for vector embeddings in milliseconds.</p>

            <div class='post-image-container'><img src='assets/images/rag-data.png' alt='Terminal Benchmark and Execution Report'></div>
        `,
        image: "",
        repoUrl: "",
        tags: ["Python", "Rust", "PyO3", "Rayon", "RAG", "AI Engineering"]
    },
    {
        title: "ELT Pipeline Automating Weather Data Ingestion with dlt, DuckDB, dbt, and GitHub Actions",
        excerpt: `
            <p>For this project, I built an automated end-to-end ELT data pipeline designed to ingest real-time weather metrics from the Open-Meteo API for multiple cities including Sao Paulo, Rio de Janeiro, and Curitiba. The core motivation was to create a data architecture using modern stack tools.</p>
            
            <p>Python plays a fundamental role across the entire backend architecture. I used Python to write custom data generators, handle API request exceptions, manage environment configurations, and integrate the <strong>dlt</strong> package to stream structured records straight into the local <strong>DuckDB</strong> columnar database without complex boilerplate setup.</p>

            <p>The data flow starts by extracting live JSON payloads from public endpoints. By structuring the extraction logic cleanly, the pipeline captures weather attributes like temperature, humidity, wind speed, and weather codes along with precise UTC ingestion timestamps before loading them into the database.</p>

            <div class='post-image-container'>
                <img src='assets/images/dlt-duckdb.png' alt='Pipeline Architecture'>
            </div>

            <h4>Automation and Orchestration</h4>
            <p>To ensure the pipeline runs without manual intervention, everything is orchestrated via <strong>GitHub Actions</strong>. The workflow configuration triggers automatically on a scheduled cron job every ten minutes, setting up a clean Python environment, installing dependencies, and executing the ingestion script.</p>
            
            <div class='post-image-container'><img src='assets/images/github-workflow.png' alt='GitHub Actions Workflow Execution'></div>

            <h4>Transformations and Data Quality</h4>
            <p>Once the raw data lands in DuckDB, <strong>dbt</strong> takes over to model and structure the information. Utilizing the configured project structure inside the transform directory, dbt runs models materialized as tables and executes automated data quality tests to validate the integrity of the data on every single run.</p>
        `,
        image: "",
        repoUrl: "https://github.com/lia-dviz/dlt-duckdb-weather-pipeline",
        tags: ["Python", "dlt", "DuckDB", "dbt", "GitHub Actions"]
    },
    {
        title: "ELT Pipeline for Ingesting, Modeling, and Visualizing Top Characters Data from the AniList API",
        excerpt: `
            <p>For this project, I built an end-to-end data pipeline focused on extracting popular character statistics from the public AniList GraphQL API, storing the raw payloads in a PostgreSQL Data Warehouse, transforming the attributes using dbt, and serving the final analytical dataset through a custom interactive web dashboard. Project structure:</p>
            
            <div class="project-tree">
                <ul>
                    <li><i class="fa-solid fa-folder"></i> <strong>dbt_project/</strong> 
                        <ul>
                            <li><i class="fa-solid fa-file-code"></i> dbt_project.yml</li>
                            <li><i class="fa-solid fa-file-code"></i> models/</li>
                        </ul>
                    </li>
                    <li><i class="fa-solid fa-folder"></i> <strong>extract/</strong> 
                        <ul>
                            <li><i class="fa-solid fa-file-code"></i> main_flow.py</li>
                        </ul>
                    </li>
                    <li><i class="fa-solid fa-folder"></i> <strong>viz/</strong> 
                        <ul>
                            <li><i class="fa-solid fa-file-code"></i> app.py</li>
                        </ul>
                    </li>
                </ul>
            </div>

            <h4>Extraction and Orchestration</h4>
            <p>The extraction layer is built using Python alongside <strong>Prefect</strong> for workflow orchestration and error retry management. The script queries the AniList GraphQL endpoint to fetch top character details including ratings, native/full names, large avatar URLs, favorite counts, and their top associated anime and manga media.</p>
            
            <p>The extracted records are then loaded directly into a relational PostgreSQL database table named <code class="code-label">raw_characters</code>, setting up the raw staging layer for downstream modeling.</p>

            <div class='post-image-container'><img src='assets/images/elt_anilist.png' alt='AniList Pipeline Execution'></div>

            <h4>Modeling with dbt</h4>
            <p>Once raw data is available in the data warehouse, <strong>dbt</strong> takes over the transformation phase. Using structured SQL models configured as tables, the pipeline cleans and ranks characters based on their favorite counts, processes string concatenation for native names, and prepares clean dimensions ready for analytics consumption.</p>

            <h4>Data Visualization</h4>
            <p>To present the insights clearly, I developed a web application using <strong>Plotly Dash</strong>. It queries the modeled tables from PostgreSQL, parses the anime and mangaographies, and renders a responsive, styled interface featuring custom cards, avatars, and metrics.</p>
            
            <div class='post-image-container'>
                <img src='assets/images/anilist-plotly.gif' alt='AniList Dash Application'>
                <div class="image-caption">Built with Plotly Dash</div>
            </div>
        `,
        image: "",
        repoUrl: "https://github.com/lia-dviz/Anilist-Pipeline",
        tags: ["PostgreSQL", "dbt", "Prefect", "Python", "Plotly Dash"]
    },
    {
        title: "A FastAPI Security Gateway for AI Applications",
        excerpt: `
            <p>I built this FastAPI security gateway to practice API development. It serves to protect AI models by intercepting and filtering malicious inputs or prompt injections before they reach downstream processing pipelines. The application features a dedicated <code>POST /v1/execute</code> endpoint that validates user IDs and prompts in real-time, alongside a simple health check route at <code>GET /</code> to monitor operational status. Everything is containerized using a Dockerfile.</p>

            <p>The core logic uses a security guard module that scans incoming requests against a strict blacklist of forbidden keywords like ignore, delete, admin, password, or drop table. If any malicious pattern is detected, the API immediately blocks the payload and returns an HTTP 403 Forbidden status code.</p>

            <div class='post-image-container'>
                <img src='assets/images/api.png' alt='SafePrompt API Structure'>
            </div>
        `,
        image: "",
        repoUrl: "https://github.com/lia-dviz/Safe-Prompt-API",
        tags: ["Python", "FastAPI", "Docker", "Security"]
    }
];

let activeSelectedTag = null;
let searchQuery = "";

function renderPosts() {
    const feedContainer = document.getElementById('recent-posts');
    if (!feedContainer) return;
    feedContainer.innerHTML = '';

    const query = searchQuery.trim().toLowerCase();

    const filteredPosts = posts.filter(post => {
        const matchesTag = activeSelectedTag ? (post.tags && post.tags.includes(activeSelectedTag)) : true;

        const matchesQuery = query === "" ||
            post.title.toLowerCase().includes(query) ||
            (post.tags && post.tags.some(tag => tag.toLowerCase().includes(query)));

        return matchesTag && matchesQuery;
    });

    if (filteredPosts.length === 0) {
        feedContainer.innerHTML = `<p style="color: #888; text-align: center; padding: 2rem 0;">No posts found.</p>`;
        return;
    }

    filteredPosts.forEach((post, index) => {
        let tagsHtml = '';
        if (post.tags && post.tags.length > 0) {
            const tagsList = post.tags.map(t => `<a class="post-tag" onclick="filterByTag('${t}')"><i class="fa-solid fa-tag"></i> ${t}</a>`).join(' ');
            tagsHtml = `<div class="recent-post-tags">${tagsList}</div>`;
        }

        let repoBtnHtml = '';
        if (post.repoUrl) {
            repoBtnHtml = `
                <div class="post-btn-container">
                    <a href="${post.repoUrl}" target="_blank" class="post-repo-btn">
                        <i class="fa-brands fa-github"></i> See on Github
                    </a>
                </div>
            `;
        }

        let postTitleHtml = '';
        if (index === 0 || index === 1 || index === 3) {
            postTitleHtml = `<div class="post-title" style="color: #6ea4cf; font-size: 2.1rem; font-weight: 400;">${post.title}</div>`;
        } else if (index === 2) {
            postTitleHtml = `<div class="post-title"><a href="https://lia-dviz.github.io/data-viz-gallery/" target="_blank">${post.title}</a></div>`;
        } else {
            const postLink = post.repoUrl || '#';
            postTitleHtml = `<div class="post-title"><a href="${postLink}" target="_blank">${post.title}</a></div>`;
        }

        const dividerHtml = index < filteredPosts.length - 1 ? '<hr class="post-divider">' : '';

        const postElement = document.createElement('article');
        postElement.className = 'recent-post-item';
        postElement.innerHTML = `
            ${postTitleHtml}
            <div class="recent-post-content">
                <div>${post.excerpt}</div>
            </div>
            ${tagsHtml}
            ${repoBtnHtml}
            ${dividerHtml}
        `;
        feedContainer.appendChild(postElement);
    });

    if (window.twemoji) {
        twemoji.parse(feedContainer);
    }
}

function handleSearch(value) {
    showSection('home');
    searchQuery = value;
    renderPosts();
}

function filterByTag(tagName) {
    showSection('home');
    if (activeSelectedTag === tagName) {
        activeSelectedTag = null;
    } else {
        activeSelectedTag = tagName;
    }
    renderPosts();
    renderSidebarTags();
}

function renderSidebarTags() {
    const tagCounts = {};
    posts.forEach(post => {
        if (post.tags) {
            post.tags.forEach(tag => {
                tagCounts[tag] = (tagCounts[tag] || 0) + 1;
            });
        }
    });

    const sidebarTagList = document.getElementById('sidebar-tag-list');
    if (!sidebarTagList) return;

    sidebarTagList.innerHTML = '';
    const tagNames = Object.keys(tagCounts);
    if (tagNames.length === 0) return;

    const counts = Object.values(tagCounts);
    const minCount = Math.min(...counts);
    const maxCount = Math.max(...counts);
    const minSize = 0.85;
    const maxSize = 1.45;

    tagNames.forEach((tag, idx) => {
        const count = tagCounts[tag];
        const ratio = maxCount === minCount ? 0.5 : (count - minCount) / (maxCount - minCount);
        const fontSize = (minSize + ratio * (maxSize - minSize)).toFixed(2);

        const span = document.createElement('span');
        const isActive = activeSelectedTag === tag ? 'active' : '';
        span.className = `sidebar-tag-item ${isActive}`;
        span.style.fontSize = `${fontSize}rem`;
        span.onclick = () => filterByTag(tag);
        span.textContent = tag;
        sidebarTagList.appendChild(span);

        if (idx < tagNames.length - 1) {
            const sep = document.createElement('span');
            sep.className = 'sidebar-tag-sep';
            sep.textContent = ', ';
            sidebarTagList.appendChild(sep);
        }
    });
}

function showSection(sectionName) {
    const homeSection = document.getElementById('home-section');
    const aboutSection = document.getElementById('about-section');

    if (sectionName === 'about') {
        if (homeSection) homeSection.style.display = 'none';
        if (aboutSection) aboutSection.style.display = 'block';
    } else {
        if (homeSection) homeSection.style.display = 'block';
        if (aboutSection) aboutSection.style.display = 'none';
    }

    if (window.twemoji) {
        twemoji.parse(document.body);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    renderPosts();
    renderSidebarTags();

    if (typeof L2Dwidget !== 'undefined') {
        L2Dwidget.init({
            model: {
                jsonPath: "assets/live2d/model.json"
            },
            display: {
                position: "left",
                width: 250,
                height: 380,
                hOffset: -40,
                vOffset: 0
            },
            mobile: {
                show: false,
                scale: 0.5
            },
            react: {
                opacity: 1
            }
        });
    }

    if (window.twemoji) {
        twemoji.parse(document.body);
    }
});

document.addEventListener('DOMContentLoaded', () => {
    const backToTopButton = document.getElementById('back-to-top');

    if (backToTopButton) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backToTopButton.classList.add('show');
            } else {
                backToTopButton.classList.remove('show');
            }
        });

        backToTopButton.addEventListener('click', () => {
            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });
        });
    }
});

document.addEventListener('DOMContentLoaded', () => {
    renderPosts();
    renderSidebarTags();
    initLive2D();

    if (window.twemoji) {
        twemoji.parse(document.body);
    }
});