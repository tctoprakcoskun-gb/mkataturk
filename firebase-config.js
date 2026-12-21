const p1 = "https://www.";
const p2 = "gstatic.com";
const p3 = "/firebasejs/9.23.0/";
const cdnBase = p1 + p2 + p3;

const { initializeApp } = await import(cdnBase + "firebase-app.js");
const {
    getDatabase,
    ref,
    set,
    update,
    remove,
    get,
    push,
    onValue,
    onDisconnect
} = await import(cdnBase + "firebase-database.js");

const dbHost = "ataturk-okey-default-rtdb";
const firebaseConfig = {
    databaseURL: "https://" + dbHost + ".firebaseio.com"
};

const app = initializeApp(firebaseConfig);
const rtdb = getDatabase(app);

function normalizePath(basePath, subPath) {
    const cleanBase = String(basePath || "").replace(/^\/+|\/+$/g, "");
    const cleanSub = String(subPath || "").replace(/^\/+|\/+$/g, "");
    if (!cleanBase) return cleanSub;
    if (!cleanSub) return cleanBase;
    return cleanBase + "/" + cleanSub;
}

function createCompatRef(path) {
    const normalizedPath = normalizePath("", path);
    const dbRef = ref(rtdb, normalizedPath);

    return {
        set: (val) => set(dbRef, val),
        update: (val) => update(dbRef, val || {}),
        remove: () => remove(dbRef),
        once: (event, cb) => {
            const promise = get(dbRef);
            if (typeof cb === "function") {
                return promise.then((snap) => cb(snap)).catch((err) => {
                    console.warn("Firebase once hatası:", err);
                });
            }
            return promise;
        },
        on: (event, cb) => {
            if (typeof cb !== "function") return () => {};
            return onValue(
                dbRef,
                (snap) => cb(snap),
                (err) => console.warn("Firebase on hatası:", err)
            );
        },
        push: (val) => push(dbRef, val),
        child: (subPath) => createCompatRef(normalizePath(normalizedPath, subPath)),
        limitToLast: () => ({
            on: (event, cb) => {
                if (typeof cb !== "function") return () => {};
                return onValue(
                    dbRef,
                    (snap) => cb(snap),
                    (err) => console.warn("Firebase limitToLast hatası:", err)
                );
            }
        }),
        onDisconnect: () => ({
            set: (val) => onDisconnect(dbRef).set(val),
            remove: () => onDisconnect(dbRef).remove(),
            cancel: () => onDisconnect(dbRef).cancel()
        })
    };
}

// Mevcut kodlarınla tam uyumlu çalışan köprü (db.ref yapısı)
window.db = {
    ref: function (path) {
        return createCompatRef(path);
    }
};

// MKA XP ve sıralama sistemi için doğrudan köprü
window.MKA_DB_BRIDGE = {
    read: function (path) {
        return get(ref(rtdb, normalizePath("", path))).then((snap) =>
            snap && snap.exists() ? snap.val() : null
        );
    },
    write: function (path, val) {
        return set(ref(rtdb, normalizePath("", path)), val);
    },
    patch: function (path, val) {
        return update(ref(rtdb, normalizePath("", path)), val || {});
    },
    remove: function (path) {
        return remove(ref(rtdb, normalizePath("", path)));
    },
    watch: function (path, cb) {
        if (typeof cb !== "function") return () => {};
        return onValue(
            ref(rtdb, normalizePath("", path)),
            (snap) => cb(snap && snap.exists() ? snap.val() : null),
            (err) => console.warn("Firebase watch hatası:", err)
        );
    }
};

window.getDiscordUsername = function () {
    return (
        localStorage.getItem("discordUsername") ||
        sessionStorage.getItem("discordUsername") ||
        ""
    );
};
