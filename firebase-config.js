const p1 = "https://www.";
const p2 = "gstatic.com";
const p3 = "/firebasejs/9.23.0/";
const cdnBase = p1 + p2 + p3;

const { initializeApp } = await import(cdnBase + "firebase-app.js");
const { getDatabase, ref, set, get, push, onValue, onDisconnect } = await import(cdnBase + "firebase-database.js");

const dbHost = "ataturk-okey-default-rtdb";
const firebaseConfig = {
    databaseURL: "https://" + dbHost + ".firebaseio.com"
};

const app = initializeApp(firebaseConfig);
const rtdb = getDatabase(app);

// Mevcut kodlarınla tam uyumlu çalışan köprü (db.ref yapısı)
window.db = {
    ref: function (path) {
        const dbRef = ref(rtdb, path);
        return {
            set: (val) => set(dbRef, val),
            once: (event, cb) => get(dbRef).then((snap) => cb(snap)),
            on: (event, cb) => onValue(dbRef, (snap) => cb(snap)),
            push: (val) => push(dbRef, val),
            child: (subPath) => window.db.ref(path + "/" + subPath),
            limitToLast: () => ({
                on: (event, cb) => onValue(dbRef, (snap) => cb(snap))
            }),
            onDisconnect: () => ({
                set: (val) => onDisconnect(dbRef).set(val)
            })
        };
    }
};

// MKA XP ve sıralama sistemi için doğrudan köprü
window.MKA_DB_BRIDGE = {
    read: function (path) {
        return get(ref(rtdb, path)).then((snap) => (snap && snap.exists() ? snap.val() : null));
    },
    write: function (path, val) {
        return set(ref(rtdb, path), val);
    },
    watch: function (path, cb) {
        return onValue(ref(rtdb, path), (snap) => {
            cb(snap && snap.exists() ? snap.val() : null);
        });
    }
};

window.getDiscordUsername = function () {
    return localStorage.getItem("discordUsername") || sessionStorage.getItem("discordUsername") || "";
};
