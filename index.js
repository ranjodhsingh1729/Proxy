const express = require("express");
const morgan = require("morgan");
const helmet = require("helmet");
const cors = require("cors");
const axios = require("axios");


// APP
const app = express();

// MiddleWare To Parse JSON
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan("combined"));
app.use(helmet());
app.use(cors());


// Get The Token
const PORT = process.env.PORT || 3000;
const BASE = process.env.TOKEN || "https://api.github.com";
const TOKEN = process.env.TOKEN || "NO REAL TOKEN WAS FOUND";
const CACHE_SECONDS = process.env.CACHE_SECONDS || 60000;


// Cache
const cache = new Map();


// Catch All Routes
app.use(async (req, res) => {
    try {
        const cacheKey = req.url;
        const cachedEntry = cache.get(cacheKey);

        if (cachedEntry && (Date.now() - cachedEntry.timestamp < CACHE_SECONDS * 1000)) {
            console.log(`[CACHE HIT] ${cacheKey}`);
            const headers = { ...cachedEntry.headers };
            delete headers["transfer-encoding"];
            delete headers["content-encoding"];
            delete headers["content-length"];
            res.status(cachedEntry.status).set(headers).send(cachedEntry.data);
            return;
        }

        console.log(`[CACHE MISS] ${cacheKey}`);
        const target = `${BASE}${req.url}`;

        const response = await axios(
            {
                method: req.method,
                url: target,
                headers: {
                    ...req.headers,
                    host: "api.github.com",
                    authorazation: `Bearer ${TOKEN}`,
                },
                data: req.body,
                params: req.query,
                validateStatus: () => true,
            }
        );
        
        if (response.status === 200) {
            const newCacheEntry = {
                status: response.status,
                headers: response.headers,
                data: response.data,
                timestamp: Date.now()
            };
            cache.set(cacheKey, newCacheEntry);
        }

        const headers = { ...response.headers };
        delete headers["transfer-encoding"];
        delete headers["content-encoding"];
        delete headers["content-length"];
        res.status(response.status).set(headers).send(response.data);
    } catch (err) {
        console.error("Relay Error:", err.message);
        res.status(500).json({ error: "Relay Failed"});
    }
});


app.listen(PORT, () => {
  console.log(`Relay API Running At http://localhost:${PORT}!`);
});