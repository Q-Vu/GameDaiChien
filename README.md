# ⚡ NEXUS PULSE — Đấu Trường Hành Động Đa Người Chơi

Game hành động đấu trường hiện đại (Top-Down Multiplayer Action Arena) nơi nhiều người chơi có thể **tiêu diệt** *hoặc* **hỗ trợ, hồi máu, cứu sống và lập liên minh** lẫn nhau trong thời gian thực!

---

## 🎮 Điểm Nổi Bật

- **Cơ chế kép "Tiêu diệt HOẶC Hỗ trợ":**
  - **Chuột trái (`LMB`):** Bắn đạn plasma tiêu diệt đối thủ, nhặt Lõi Năng Lượng và nạp Siêu Kỹ Năng.
  - **Chuột phải (`RMB`) hoặc phím `E`:** Bắn **Tia Sinh Học (Support Beam)** để hồi máu, nạp giáp, tăng tốc chạy (+18%) và **cứu sống người chơi đang Gục Ngã**.
  - **Trong chế độ `Loạn Đấu Pact` (Free-For-All):** Hồi máu cho người lạ sẽ gửi **Tín Hiệu Hòa Bình**. Nếu họ hồi máu lại trong 6 giây, hai bạn lập **Liên Minh (Pact)** có dây năng lượng nối nhau và chia điểm hỗ trợ! Bất cứ lúc nào bạn cũng có thể nhấn **`B`** để rời liên minh êm đẹp — hoặc **bắn liên tiếp 2 phát** để **PHẢN BỘI** (ăn lõi thưởng nhưng bị **TRUY NÃ**!).
- **Trạng thái Gục Ngã (Downed):** Khi hết máu không chết ngay mà có 6 giây bò chậm chờ đồng đội (hoặc bất kỳ ai) cứu dậy, hoặc kẻ địch kết liễu!
- **3 Lớp Nhân Vật:**
  - **Tiên Phong (`Vanguard`):** Cân bằng, giáp dày, hỏa lực ổn định.
  - **Sát Thủ (`Striker`):** Bắn nhanh, chạy nhanh, hồi lướt cực lẹ.
  - **Hộ Vệ (`Medic`):** Hồi máu mạnh, tầm tia xa, cứu người siêu tốc, Siêu Kỹ Năng hồi diện rộng.
- **2 Chế Độ Chơi:**
  - **⚔️ Đội Đấu (Lam vs Hồng):** Phối hợp tranh chấp **Khu Trung Tâm (Nexus Zone)** và đạt 600 điểm (hoặc dẫn đầu sau 3 phút).
  - **🤝 Loạn Đấu Pact:** Tự do tiêu diệt, kết đồng minh, phản bội, săn kẻ bị truy nã để chạm 260 điểm!
- **Bot Thông Minh (AI):** Tự động bù chỗ trống (tối đa 8 chiến binh), biết di chuyển né đòn, hồi máu, cứu đồng đội, tranh Nexus Zone và lập liên minh!
- **Đồ họa & Âm thanh Hiện Đại:** Neon-glass Canvas 2D mượt mà, rung màn hình, hiệu ứng hạt, tia năng lượng cong, radar mini, biểu cảm nhanh (`1–5`), hỗ trợ cả PC lẫn cảm ứng **Mobile**.
- **Âm thanh Web Audio:** Tổng hợp trực tiếp bằng code, không phụ thuộc file MP3 bên ngoài.

---

## 🕹️ Điều Khiển

| Phím / Thao tác | Chức năng |
|---|---|
| `W A S D` / Phím mũi tên | Di chuyển |
| Chuột | Ngắm bắn |
| `Chuột trái` | Bắn tiêu diệt |
| `Chuột phải` / `E` | Tia hỗ trợ: hồi máu, cứu sống, lập liên minh |
| `Space` / `Shift` | Lướt né đòn (có i-frames) |
| `Q` | Siêu Kỹ Năng **Pulse Nova** (nổ sát thương địch + hồi máu/giáp đồng minh) |
| `B` | Rời liên minh (trong Loạn Đấu Pact) |
| `Tab` | Mở Bảng Điểm, đổi lớp nhân vật / đội / điều khiển chủ phòng |
| `1` – `5` | Gửi tín hiệu / biểu cảm nhanh |

---

## 🚀 Chạy Trên Máy Cá Nhân (Local & LAN)

### Yêu cầu
- **Node.js 18+** (khuyến nghị 20+)

### Cách chạy
```bash
npm install
npm start
```
Mở trình duyệt tại: **http://localhost:3000**

Chơi cùng bạn bè chung Wi-Fi/LAN: mở `http://<IP-máy-bạn>:3000` (VD: `http://192.168.1.15:3000`).

### Chạy kiểm thử mô phỏng
```bash
npm test
```

---

## 🌐 Hướng Dẫn Đưa Game Lên Mạng (Publish Online Miễn Phí)

Dự án đã được cấu hình sẵn cho cả **Netlify** (`netlify.toml`, `public/js/config.js`) lẫn backend **Render/Docker** (`render.yaml`, `Dockerfile`, `.env.example`, `/health`, CORS).

### Cách 0: Publish Lên Netlify (https://app.netlify.com/)
> **Lưu ý:** Netlify chuyên host trang web tĩnh (HTML/CSS/JS), không chạy trực tiếp `server.js` (WebSocket). Game vẫn **chạy mượt ngay lập tức trên Netlify** ở chế độ Đấu Với Bot, và có thể kết nối tới backend Online miễn phí trên Render bất kỳ lúc nào!

- **Kéo thả nhanh (30 giây):**
  1. Mở [https://app.netlify.com/drop](https://app.netlify.com/drop) (hoặc đăng nhập `https://app.netlify.com/` → **Add new site** → **Deploy manually**).
  2. Kéo **đúng thư mục `public`** (`D:\VUNGAN\Game\Game-Vui\Game1\public`) thả vào trình duyệt.
  3. Nhận ngay link `https://ten-game-cua-ban.netlify.app`!
- **Kết nối GitHub tự động:**
  1. Push repo lên GitHub → vào `https://app.netlify.com/` → **Add new site** → **Import an existing project**.
  2. Chọn repo của bạn — Netlify sẽ tự đọc `netlify.toml` (`publish = "public"`, không cần lệnh build) → bấm **Deploy site**.
- **Bật Multiplayer nhiều người thật ngay trên link Netlify:**
  1. Deploy backend `server.js` miễn phí lên **Render.com** (xem *Cách 1* bên dưới) để lấy URL dạng `https://nexus-pulse-xxx.onrender.com`.
  2. Điền URL đó vào file `public/js/config.js` (`window.NEXUS_SERVER_URL = 'https://...';`) rồi deploy lại Netlify — **HOẶC** bấm trực tiếp vào nhãn **"Chế độ Bot / Static"** ở góc trên phải sảnh game để dán URL server!

### Cách 1: Render.com (Full Multiplayer Online 1 Link — Miễn phí!)
1. Đưa thư mục này lên một kho GitHub mới (`git init`, `git add .`, `git commit`, `git push`).
2. Đăng nhập [Render.com](https://render.com) → chọn **New +** → **Web Service** (hoặc **Blueprint** để tự đọc `render.yaml`).
3. Kết nối repository GitHub của bạn:
   - **Runtime:** `Node`
   - **Build Command:** `npm install --omit=dev`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health`
4. Nhấn **Create Web Service**. Sau 1–2 phút, Render sẽ cấp link dạng:
   `https://nexus-pulse-xxx.onrender.com`
5. Gửi link (hoặc bấm nút **PHÒNG → Mời** trong game để chép link `?room=XXXX`) cho bạn bè chơi chung ngay!

### Cách 2: Railway.app / Fly.io / VPS (Docker)
- **Railway:** Tạo project từ repo GitHub, Railway tự nhận `package.json` và chạy `npm start`.
- **Docker:**
  ```bash
  docker build -t nexus-pulse .
  docker run -p 3000:3000 nexus-pulse
  ```

### Cách 3: Hosting Tĩnh (GitHub Pages / Netlify / Vercel)
- Thư mục `public/` hoàn toàn **không cần build step**.
- Khi không có server Node.js, game **tự động chạy ở chế độ Đấu Với Bot** bằng cùng một bộ engine mô phỏng (`public/js/shared-engine.js`).
- Nếu muốn giao diện trên GitHub Pages kết nối tới server backend trên Render, chỉ cần mở link kèm tham số:
  `https://ban.github.io/nexus-pulse/?server=https://nexus-pulse-xxx.onrender.com`

---

## 📁 Cấu Trúc Thư Mục

```text
Game1/
├── server.js                  # Authoritative Node.js + Express + Socket.IO server
├── package.json               # Scripts & dependencies
├── render.yaml                # Cấu hình deploy nhanh lên Render.com
├── Dockerfile                 # Cấu hình container Docker
├── .env.example               # Mẫu biến môi trường (PORT, CORS_ORIGIN)
├── TEAM_COLLAB.md             # Ghi chú hợp tác Nhóm trưởng & Thành viên
├── README.md                  # Hướng dẫn chơi & publish online
├── scripts/
│   └── smoke-test.js          # Bộ test tự động cho engine game
└── public/
    ├── index.html             # Giao diện sảnh, HUD, bảng điểm, mobile touch
    ├── css/style.css          # Phong cách Neon-Glass hiện đại, responsive
    └── js/
        ├── shared-engine.js   # Core simulation dùng chung cho cả Server & Browser
        ├── audio.js           # Synthesizer âm thanh Web Audio API
        ├── renderer.js        # Canvas 2D renderer (ánh sáng, hạt, beam, minimap)
        └── app.js             # Controller kết nối Socket.IO + fallback offline
```
