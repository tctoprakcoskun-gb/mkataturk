const firebaseConfig = {
    databaseURL: "https://firebaseio.com"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.database();

// Discord'dan giriş yapan kullanıcının gerçek adını al
function getDiscordUsername() {
    return localStorage.getItem("discordUsername") || sessionStorage.getItem("discordUsername") || "";
}
