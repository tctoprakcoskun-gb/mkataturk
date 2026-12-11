document.addEventListener("DOMContentLoaded", function () {
    if (document.querySelector(".mka-ai-widget")) return;

    const style = document.createElement("style");
    style.innerHTML = `
        .mka-ai-widget { position: fixed; bottom: 24px; right: 24px; z-index: 9999; font-family: 'Montserrat', sans-serif; }
        .mka-ai-btn { width: 58px; height: 58px; border-radius: 50%; background: linear-gradient(135deg, #E30A17, #ff2a38); color: #fff; border: 2px solid rgba(255,255,255,0.25); font-size: 1.5rem; cursor: pointer; box-shadow: 0 6px 25px rgba(227,10,23,0.5); transition: transform 0.3s ease, box-shadow 0.3s ease; display: flex; align-items: center; justify-content: center; }
        .mka-ai-btn:hover { transform: scale(1.08); box-shadow: 0 8px 32px rgba(255,42,56,0.85); }
        .mka-ai-box { position: absolute; bottom: 72px; right: 0; width: 350px; background: linear-gradient(165deg, #270e14 0%, #14080b 100%); border: 1px solid rgba(227,10,23,0.6); border-top: 3px solid #ff2a38; border-radius: 16px; box-shadow: 0 18px 50px rgba(0,0,0,0.85), 0 0 32px rgba(227,10,23,0.28); overflow: hidden; display: none; flex-direction: column; }
        .mka-ai-box.open { display: flex; }
        .mka-ai-header { background: rgba(227,10,23,0.24); padding: 14px 16px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid rgba(227,10,23,0.38); }
        .mka-ai-title { display: flex; align-items: center; gap: 10px; }
        .mka-ai-title i { color: #ffe08a; font-size: 1.2rem; }
        .mka-ai-title h4 { font-size: 0.95rem; color: #fff; margin: 0; }
        .mka-ai-title span { font-size: 0.72rem; color: #ffadb2; }
        .mka-ai-close { background: none; border: none; color: #cbc5c7; font-size: 1.1rem; cursor: pointer; }
        .mka-ai-messages { padding: 16px; height: 310px; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; }
        .ai-msg { padding: 10px 13px; border-radius: 12px; font-size: 0.84rem; line-height: 1.48; max-width: 86%; }
        .ai-msg.bot { background: rgba(38,15,20,0.95); border: 1px solid rgba(227,10,23,0.38); color: #f0ecee; align-self: flex-start; }
        .ai-msg.user { background: linear-gradient(90deg, #E30A17, #ff2a38); color: #fff; align-self: flex-end; }
        .mka-ai-quick { padding: 9px 12px; display: flex; gap: 6px; flex-wrap: wrap; border-top: 1px solid rgba(227,10,23,0.28); background: rgba(20,8,11,0.6); }
        .mka-ai-quick button { background: rgba(227,10,23,0.2); border: 1px solid rgba(227,10,23,0.48); color: #ffadb2; font-size: 0.72rem; font-weight: 600; padding: 4px 10px; border-radius: 50px; cursor: pointer; transition: all 0.2s ease; }
        .mka-ai-quick button:hover { background: #E30A17; color: #fff; }
        .mka-ai-input { display: flex; border-top: 1px solid rgba(227,10,23,0.38); background: #0d0507; }
        .mka-ai-input input { flex: 1; background: transparent; border: none; padding: 12px; color: #fff; font-size: 0.85rem; outline: none; }
        .mka-ai-input button { background: #E30A17; border: none; color: #fff; padding: 0 16px; cursor: pointer; font-size: 0.95rem; transition: background 0.2s ease; }
        .mka-ai-input button:hover { background: #ff2a38; }
    `;
    document.head.appendChild(style);

    const widget = document.createElement("div");
    widget.className = "mka-ai-widget";
    widget.innerHTML = `
        <button class="mka-ai-btn" title="MKA Asistan"><i class="fa-solid fa-robot"></i></button>
        <div class="mka-ai-box">
            <div class="mka-ai-header">
                <div class="mka-ai-title">
                    <i class="fa-solid fa-star"></i>
                    <div><h4>MKA Asistan</h4><span>Çevrimiçi • Topluluk & Tarih Botu</span></div>
                </div>
                <button class="mka-ai-close"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="mka-ai-messages" id="mkaAiMessages">
                <div class="ai-msg bot">Merhaba! Ben <strong>MKA Asistan</strong>. Sunucumuz, kayıt işlemleri, yetkili alımı, oyun kanalları veya Atatürk hakkında merak ettiklerini bana sorabilirsin.</div>
            </div>
            <div class="mka-ai-quick">
                <button data-q="Nasıl kayıt olurum?">Nasıl kayıt olurum?</button>
                <button data-q="Yetkili alımı var mı?">Yetkili alımı var mı?</button>
                <button data-q="Discord linki ne?">Discord linki ne?</button>
                <button data-q="Atatürk'ün doğum tarihi">Atatürk'ün doğum tarihi</button>
                <button data-q="Sunucuda hangi oyun kanalları var">Sunucuda hangi oyun kanalları var</button>
            </div>
            <div class="mka-ai-input">
                <input type="text" id="mkaAiInput" placeholder="Bir soru yazın...">
                <button id="mkaAiSend"><i class="fa-solid fa-paper-plane"></i></button>
            </div>
        </div>
    `;
    document.body.appendChild(widget);

    const aiBox = widget.querySelector(".mka-ai-box");
    const aiInput = document.getElementById("mkaAiInput");
    const aiMessages = document.getElementById("mkaAiMessages");

    widget.querySelector(".mka-ai-btn").onclick = () => aiBox.classList.toggle("open");
    widget.querySelector(".mka-ai-close").onclick = () => aiBox.classList.remove("open");
    document.getElementById("mkaAiSend").onclick = sendMkaMsg;
    aiInput.addEventListener("keypress", (e) => { if (e.key === "Enter") sendMkaMsg(); });

    widget.querySelectorAll(".mka-ai-quick button").forEach((btn) => {
        btn.onclick = () => {
            aiInput.value = btn.getAttribute("data-q");
            sendMkaMsg();
        };
    });

    async function sendMkaMsg() {
        const text = aiInput.value.trim();
        if (!text) return;
        appendMsg(text, "user");
        aiInput.value = "";

        const loadingId = "loading-" + Date.now();
        appendMsg("MKA Asistan düşünüyor...", "bot", loadingId);

        const workerUrl = "https://" + "mka-sistem.tctoprakcoskun.workers.dev";
        try {
            const response = await fetch(workerUrl, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: text })
            });
            const data = await response.json();
            const loadingEl = document.getElementById(loadingId);
            if (loadingEl) loadingEl.innerHTML = data.reply;
        } catch (err) {
            const loadingEl = document.getElementById(loadingId);
            if (loadingEl) loadingEl.innerHTML = 'Şu an bağlantı kurulamadı, lütfen sunucumuzdaki <strong>#destek</strong> kanalından bize ulaşın.';
        }
    }

    function appendMsg(text, sender, id) {
        const div = document.createElement("div");
        div.className = "ai-msg " + sender;
        if (id) div.id = id;
        div.innerHTML = text;
        aiMessages.appendChild(div);
        aiMessages.scrollTop = aiMessages.scrollHeight;
    }
});
