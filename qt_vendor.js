// C:/Users/Admin/.gemini/antigravity/scratch/tv-overlay-pro/qt_vendor.js

// 1:1 Drawing & Settings Engine ported directly from QT-Quan Tai Bay

/* Canonical 4-asset display & tick metadata registry (syncs with schemas/assets.json). */
(() => {
  const REGISTRY = Object.freeze([
    { symbol: 'NQ1!', micro: 'MNQ1!', name: 'Nasdaq 100', desc: 'Nasdaq 100 E-mini Futures · CME', exchange: 'CME', wsId: 0, quicId: 1, tickSize: 0.25, precision: 2, pointValue: 20, icon: 'nasdaq-100', group: 'indices', etf: 'QQQ', ivLabel: 'VXN', tol: 8.0, minDist: 14.0 },
    { symbol: 'ES1!', micro: 'MES1!', name: 'S&P 500', desc: 'S&P 500 E-mini Futures · CME', exchange: 'CME', wsId: 1, quicId: 2, tickSize: 0.25, precision: 2, pointValue: 50, icon: 's-and-p-500', group: 'indices', etf: 'SPY', ivLabel: 'VIX', tol: 2.5, minDist: 3.5 },
    { symbol: 'YM1!', micro: 'MYM1!', name: 'Dow Jones', desc: 'Dow Jones ($5) E-mini Futures · CBOT', exchange: 'CBOT', wsId: 2, quicId: 3, tickSize: 1.0, precision: 0, pointValue: 5, icon: 'dow-30', group: 'indices', etf: 'DIA', ivLabel: 'VXD', tol: 18.0, minDist: 25.0 },
    { symbol: 'RTY1!', micro: 'M2K1!', name: 'Russell 2000', desc: 'Russell 2000 E-mini Futures · CME', exchange: 'CME', wsId: 3, quicId: 4, tickSize: 0.1, precision: 1, pointValue: 50, icon: 'russell-2000', group: 'indices', etf: 'IWM', ivLabel: 'RVX', tol: 1.5, minDist: 2.5 }
  ]);

  const SYMBOLS = Object.freeze(REGISTRY.map(a => a.symbol));
  const BY_SYMBOL = new Map();
  const BY_GROUP = new Map();
  const ICONS = { AUTO: 'auto' };
  const BY_QUIC_ID = {};
  const TICK_SIZES = {};

  for (const item of REGISTRY) {
    BY_SYMBOL.set(item.symbol, item);
    ICONS[item.symbol] = item.icon;
    BY_QUIC_ID[item.quicId] = item.symbol;
    TICK_SIZES[item.symbol] = item.tickSize;
    if (!BY_GROUP.has(item.group)) BY_GROUP.set(item.group, []);
    BY_GROUP.get(item.group).push(item.symbol);
    if (item.micro) {
      BY_SYMBOL.set(item.micro, item);
      ICONS[item.micro] = item.icon;
      TICK_SIZES[item.micro] = item.tickSize;
    }
  }

  function cleanSym(value) {
    return String(value || '').trim().split(':').pop().toUpperCase();
  }

  function tickDecimals(tick, minDec = 0) {
    const t = Number(tick);
    if (!Number.isFinite(t) || t <= 0) return Math.max(0, minDec);
    if (t >= 1) return 0;
    const frac = (t.toFixed(7).replace(/0+$/, '').split('.')[1] || '').length;
    return Math.min(7, Math.max(minDec, frac));
  }

  const TerminalAssets = {
    REGISTRY,
    SYMBOLS,
    ICONS,
    BY_QUIC_ID,
    TICK_SIZES,
    WATCHLIST: Object.freeze(REGISTRY.map(a => [a.symbol, a.name, a.icon])),
    get(value) {
      return BY_SYMBOL.get(cleanSym(value)) || null;
    },
    groupOf(value) {
      return BY_SYMBOL.get(cleanSym(value))?.group || null;
    },
    peersFor(value) {
      const grp = this.groupOf(value);
      return grp && BY_GROUP.has(grp) ? BY_GROUP.get(grp).slice() : [];
    },
    iconFile(value) {
      return ICONS[cleanSym(value)] || null;
    },
    tickSize(symbol, metadata) {
      const mTick = Number(metadata?.tickSize);
      if (Number.isFinite(mTick) && mTick > 0) return mTick;
      const minMove = Number(metadata?.minmov);
      const priceScale = Number(metadata?.pricescale);
      if (Number.isFinite(minMove) && minMove > 0 && Number.isFinite(priceScale) && priceScale > 0) {
        return minMove / priceScale;
      }
      const entry = BY_SYMBOL.get(cleanSym(symbol));
      if (entry) return entry.tickSize;
      const s = cleanSym(symbol);
      if (s.includes('YM')) return 1.0;
      if (s.includes('RTY') || s.includes('M2K')) return 0.10;
      return 0.25;
    },
    precision(symbol, metadata, minDec = 0) {
      const tick = this.tickSize(symbol, metadata);
      return tickDecimals(tick, minDec);
    },
    tickDecimals,
    roundTick(symbol, px, metadata) {
      const n = Number(px);
      if (!Number.isFinite(n)) return 0;
      const tick = this.tickSize(symbol, metadata);
      const q = Number((Math.round(n / tick) * tick).toFixed(7));
      return Object.is(q, -0) ? 0 : q;
    },
    formatPrice(symbol, px, metadata, minDec = 0) {
      const n = Number(px);
      if (!Number.isFinite(n)) return '';
      const q = this.roundTick(symbol, n, metadata);
      const dec = this.precision(symbol, metadata, minDec);
      return q.toFixed(dec);
    },
    formatLocale(symbol, px, metadata) {
      const n = Number(px);
      if (!Number.isFinite(n)) return '—';
      const q = this.roundTick(symbol, n, metadata);
      const tick = this.tickSize(symbol, metadata);
      const dec = tick >= 1 ? 0 : tickDecimals(tick, 0);
      return q.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    },
    info(value) {
      const symbol = String(value).split(':').pop();
      const file = ICONS[symbol];
      return file ? { symbol, icon: 'assets/symbols/' + file + '.svg' } : null;
    },
    decorateSelect(select) {
      if (![...select.options].every(option => this.info(option.value))) return;
      select.classList.add('settings-asset-select');
      for (const option of select.options) {
        option.textContent = this.info(option.value).symbol;
        option.title = option.value;
      }
      const sync = () => {
        const asset = this.info(select.value);
        if (asset) {
          select.style.setProperty('--asset-icon', `url("${asset.icon}")`);
          select.title = select.value;
        }
      };
      select.addEventListener('change', sync);
      sync();
    }
  };

  if (typeof window !== 'undefined') window.TerminalAssets = TerminalAssets;
  if (typeof globalThis !== 'undefined') globalThis.TerminalAssets = TerminalAssets;
  if (typeof module !== 'undefined') module.exports = TerminalAssets;
})();


/* Translate app labels while keeping setting values, market data, and scripts intact. */
const TerminalLanguage=(()=>{
  const key='terminal_ui_language_v1';
  if(!Workspace.read('terminal_english_ui_v20261121',false)){Workspace.write(key,'en');Workspace.write('terminal_english_ui_v20261121',true);}
  const language=Workspace.read(key,'en')==='vi'?'vi':'en';
  const pairs=`Dismiss notification|\u0110\u00f3ng th\u00f4ng b\u00e1o
Test sound|Nghe th\u1eed
Theme|Ch\u1ee7 \u0111\u1ec1
Themes|Ch\u1ee7 \u0111\u1ec1
Choose an application theme. Chart and candle colors stay in Canvas settings.|Ch\u1ecdn giao di\u1ec7n \u1ee9ng d\u1ee5ng. M\u00e0u bi\u1ec3u \u0111\u1ed3 v\u00e0 m\u00e0u n\u1ebfn \u0111\u01b0\u1ee3c ch\u1ec9nh ri\u00eang trong m\u1ee5c Canvas.
Settings|Cài đặt
Language|Ngôn ngữ
Interface language|Ngôn ngữ giao diện
Click OK to save and reload in the selected language.|Bấm OK để lưu và tải lại bằng ngôn ngữ đã chọn.
Could not save the language preference.|Không lưu được ngôn ngữ giao diện.
Changes preview live on the chart|Xem trước thay đổi ngay trên biểu đồ
Close settings|Đóng cài đặt
Settings categories|Các mục cài đặt
Chart template|Mẫu biểu đồ
Template|Mẫu
Reset|Đặt lại
Cancel|Hủy
OK|OK
Save as…|Lưu thành…
Apply defaults|Dùng mặc định
Symbol|Mã giao dịch
Status line|Dòng trạng thái
Scales and lines|Thang giá và đường kẻ
Canvas|Giao diện biểu đồ
Trading|Giao dịch
Alerts|Cảnh báo
Events|Sự kiện
Toolbars|Thanh công cụ
Toolbar scale|Kích thước thanh công cụ
Reduce motion|Giảm chuyển động
On|Bật
Off|Tắt
Chart toolbars|Thanh công cụ biểu đồ
Top left|Góc trên trái
Top right|Góc trên phải
Bottom left|Góc dưới trái
Bottom right|Góc dưới phải
Left drawing tools|Công cụ vẽ bên trái
Top left toolbar|Thanh công cụ trên trái
Top right toolbar|Thanh công cụ trên phải
Drawing toolbar|Thanh công cụ vẽ
Bottom left toolbar|Thanh công cụ dưới trái
Bottom right toolbar|Thanh công cụ dưới phải
Toolbar background (fixed)|Nền thanh công cụ (cố định)
Calendar transparency|Độ trong suốt lịch
Show song-change notification|Thông báo đổi bài nhạc
Toolbars are pinned to the screen. Ctrl + , opens Settings. Chart and panel preferences save automatically.|Chỉnh kích thước thanh công cụ trực tiếp bên dưới (lưu tự động). Nhấn Ctrl + , để mở nhanh Cài đặt.
Toolbar background transparency|Độ trong suốt nền thanh công cụ
Ctrl + , opens Settings when the toolbars are hidden. Changes here save immediately.|Dùng Ctrl + , để mở Cài đặt khi thanh công cụ bị ẩn.
Candles|Nến
Chart styles|Kiểu biểu đồ
Line color|Màu đường
Line width|Độ dày đường
Body|Thân nến
Borders|Viền nến
Wick|Râu nến
Data modification|Điều chỉnh dữ liệu
Session|Phiên giao dịch
Electronic trading hours|Phiên giao dịch điện tử
Regular trading hours|Phiên chính
Electronic trading hours background|Nền ngoài phiên chính
Adjust for contract changes|Điều chỉnh khi đổi hợp đồng
Precision|Số chữ số thập phân
Default|Mặc định
Timezone|Múi giờ
Instrument|Sản phẩm
Title|Tiêu đề
Title display|Nội dung tiêu đề
Description|Mô tả
Symbol and description|Mã và mô tả
Open market status|Trạng thái mở cửa thị trường
Chart values|Giá trị trên biểu đồ
Bar change values|Thay đổi so với nến trước
Volume|Khối lượng
Last day change values|Thay đổi so với ngày trước
Buy/sell buttons|Nút mua và bán
Background|Nền
Opacity|Độ mờ
Custom color|Màu tùy chỉnh
Preset colors|Bảng màu
Hex color code|Mã màu HEX
Save swatch|Lưu màu
Hue|Sắc độ
Color area. Use left and right for saturation and up and down for brightness.|Vùng chọn màu. Dùng mũi tên trái phải để chỉnh độ bão hòa, lên xuống để chỉnh độ sáng.
Indicators|Chỉ báo
Titles|Tiêu đề chỉ báo
Inputs|Tham số đầu vào
Values|Giá trị
Price scale|Thang giá
Currency and Unit|Tiền tệ và đơn vị
Scale modes (A and L)|Chế độ thang giá (A và L)
Visible on mouse over|Hiện khi rê chuột
Always visible|Luôn hiện
Hidden|Ẩn
Lock price to bar ratio|Khóa tỷ lệ giá trên mỗi nến
Price units per bar|Đơn vị giá mỗi nến
Scales placement|Vị trí thang giá
Auto|Tự động
Right|Phải
Left|Trái
Price labels & lines|Nhãn và đường giá
No overlapping labels|Tránh chồng nhãn
Plus button|Nút dấu cộng
Countdown to bar close|Đếm ngược đóng nến
Name, value, line|Tên, giá trị và đường
Value and line|Giá trị và đường
Value|Giá trị
Line|Đường
Symbol value|Giá trị mã
Value according to scale|Giá trị theo thang giá
Raw price|Giá gốc
Previous day close|Giá đóng cửa ngày trước
Indicators and financials|Chỉ báo và dữ liệu tài chính
High and low|Cao nhất và thấp nhất
Bid and ask|Giá chào mua và chào bán
Time scale|Trục thời gian
Day of week on labels|Hiện thứ trong tuần
Date format|Định dạng ngày
Time hours format|Định dạng giờ
Save chart left edge position when changing interval|Giữ mép trái khi đổi khung
Allow extended zoom out|Cho phép thu nhỏ thêm
Chart basic styles|Kiểu biểu đồ
Solid|Màu đơn
Gradient|Chuyển màu
Bottom background|Màu nền phía dưới
Vertical grid lines|Đường lưới dọc
Horizontal grid lines|Đường lưới ngang
Pane separators|Đường phân cách các vùng
Crosshair|Con trỏ chữ thập
Watermark|Hình mờ
Drawing layer|Lớp công cụ vẽ
Under candles|Dưới nến (sắc nét)
Above candles|Trên nến (cũ)
Ticker|Mã
Name|Tên
Scales|Thang giá
Scale text size|Cỡ chữ trên trục
Scale text color|Màu chữ trên trục
Text|Chữ
Lines|Đường kẻ
Buttons|Nút
Navigation|Điều hướng
Pane|Vùng biểu đồ
Margins|Lề
Top|Trên
Bottom|Dưới
General|Chung
One-click trading|Giao dịch một lần bấm
Multiple exit levels|Nhiều mức thoát lệnh
Execution sound|Âm báo khớp lệnh
Execution volume|Âm lượng khớp lệnh
Execution tone|Kiểu âm báo khớp lệnh
Show only rejection notifications|Chỉ báo khi lệnh bị từ chối
Appearance|Hiển thị
Positions and orders|Vị thế và lệnh
Reverse position button|Nút đảo vị thế
Project order for market orders|Xem trước lệnh thị trường
Profit and loss value|Giá trị lãi lỗ
Positions|Vị thế
Position units|Đơn vị vị thế
Brackets|Lệnh SL/TP
Bracket units|Đơn vị SL/TP
Money|Tiền
Ticks|Bước giá
Percentage|Phần trăm
Execution marks|Dấu khớp lệnh
Execution labels|Nhãn khớp lệnh
Extended price lines across the entire chart width|Kéo đường giá hết chiều rộng biểu đồ
Order and position alignment|Căn lệnh và vị thế
Orders, executions, and positions in chart snapshots|Hiện lệnh, khớp lệnh và vị thế trong ảnh chụp
Chart line visibility|Hiển thị đường cảnh báo
Alert lines|Đường cảnh báo
Only active alerts|Chỉ cảnh báo đang hoạt động
Notifications|Thông báo
Automatically hide toasts|Tự ẩn thông báo
Ideas|Ý tưởng
Ideas filter|Lọc ý tưởng
All ideas|Tất cả ý tưởng
People I follow|Người tôi theo dõi
Session breaks|Ngắt phiên
Continuous contract switch|Chuyển hợp đồng liên tục
Contract switch breaks|Vạch chuyển hợp đồng
Latest news|Tin mới nhất
News notification|Thông báo tin tức
Symbol search|Tìm mã giao dịch
Search by symbol, name or exchange|Tìm theo mã, tên hoặc sàn
Enter symbol, name or exchange…|Nhập mã, tên hoặc sàn…
Futures|Hợp đồng tương lai
Currently viewed|Đang xem
No matching symbols.|Không tìm thấy mã phù hợp.
Navigate|Di chuyển
Select symbol|Chọn mã
Create price alert|Tạo cảnh báo giá
Edit price alert|Chỉnh cảnh báo giá
Create alert|Đặt Cảnh Báo
Save alert|Lưu cảnh báo
Delete alert|Xóa cảnh báo
Trading symbol:|Mã giao dịch:
Condition:|Điều kiện:
Target price:|Mức giá mục tiêu:
Crossing|Cắt qua mức giá
Above or equal|Lớn hơn hoặc bằng
Below or equal|Nhỏ hơn hoặc bằng
Reactivate triggered alert|Bật lại cảnh báo đã kích hoạt
Close|Đóng
Watchlist|Danh sách theo dõi
Watchlist panel|Theo dõi
Chart|Biểu đồ
Chart panels|Panel biểu đồ
Object tree|Cây đối tượng
Data window|Cửa sổ dữ liệu
Objects & data|Lớp & dữ liệu
Last price|Giá cuối
Waiting for price data|Đang chờ dữ liệu giá
Price source · TradingView|Nguồn giá · TradingView
No price alerts yet.|Chưa có cảnh báo giá.
+ Create alert|+ Tạo cảnh báo
Searching…|Đang tìm…
Loading…|Đang tải…
Connecting…|Đang kết nối…
Waiting for source…|Chờ nguồn…
Disconnected|Mất kết nối
Source error|Lỗi nguồn
Refresh data|Làm mới dữ liệu
Restart and refresh all source data?|Khởi động lại và làm mới toàn bộ dữ liệu nguồn?
Refresh|Làm mới
Reload chart data|Tải lại dữ liệu biểu đồ
Reconnect chart data|Kết nối lại dữ liệu biểu đồ
Chart layout|Bố cục biểu đồ
Sync in layout|Đồng bộ trong bố cục
Interval|Khung thời gian
Date range|Khoảng ngày
Updates paused|Gián đoạn
Market closed|Nghỉ phiên
No data for this symbol and timeframe|Không có dữ liệu cho mã/khung này
Change symbol|Đổi mã
Command palette|Bảng lệnh
Layout|Bố cục
Replay|Phát lại
Alert|Cảnh báo giá
Paper Trading|Giao dịch mô phỏng
Trading|Giao dịch
Buy|Mua
Sell|Bán
Music|Nhạc
Calendar|Lịch
Economic Calendar|Lịch kinh tế
Load|Tải
File|Tệp
Open original link|Mở link gốc
Expand|Mở rộng
Hide video|Ẩn video
Show video|Hiện video
Drag popup|Kéo popup
Resize popup|Đổi kích thước popup
Close popup|Đóng popup
Nothing is playing|Chưa phát nhạc
Paste a link to load the official player.|Dán link để mở trình phát chính thức.
Paste a music link or choose an audio file.|Dán link nhạc hoặc chọn tệp âm thanh.
Paste YouTube, Spotify, SoundCloud or TikTok link|Dán link YouTube, Spotify, SoundCloud hoặc TikTok
Paste a TikTok post link. Sound pages need a post that uses the sound.|Dán link bài TikTok có dùng âm thanh này. Trang âm thanh riêng không phát được.
Search scripts…|Tìm script…
Search scripts|Tìm script
☆ Favorites|☆ Yêu thích
‹/› My scripts|‹/› Script của tôi
▤ On chart|▤ Trên biểu đồ
＋ New script|＋ Script mới
Archived scripts|Script đã lưu trữ
My scripts|Script của tôi
Untitled script|Script chưa đặt tên
Paste your Pine Script v6 here…|Dán Pine Script v6 vào đây…
Output|Kết quả
Save|Lưu
Run|Chạy
Save script|Lưu script
Add to chart|Thêm vào biểu đồ
Update on chart|Cập nhật trên biểu đồ
Draft…|Bản nháp…
Draft saved|Đã lưu bản nháp
Saved|Đã lưu
Stop|Dừng
Remove|Gỡ
No matching scripts|Không tìm thấy script
No indicators on this chart|Biểu đồ chưa có chỉ báo
Star a script in My scripts to keep it here.|Đánh dấu sao trong Script của tôi để ghim ở đây.
Your saved scripts appear here.|Script đã lưu sẽ hiện ở đây.
Ready. Paste a Pine v6 indicator to get started.|Dán chỉ báo Pine v6 để bắt đầu.
Your scripts. Your workspace.|Thư viện script của bạn.
Demo account|Tài khoản demo
Create demo account|Tạo tài khoản demo
Account name|Tên tài khoản
Create account|Tạo tài khoản
Target language|Ngôn ngữ áp dụng
Favourite drawing tools|Công cụ yêu thích
Drawing tools|Công cụ vẽ
Crosshair cursor (+)|Con trỏ Crosshair (+)
Trendline (Alt + T)|Kẻ Trendline (Alt + T)
Ray|Tia Ray
Horizontal Ray|Tia ngang (Horizontal ray)
Horizontal ray (Alt + J)|Tia ngang (Alt + J)
Curve|Đường cong
Curve · Đường cong|Đường cong (Curve)
Horizontal line|Đường ngang
Text annotation (Alt + N)|Ghi chú Text (Alt + N)
Today|Hôm nay
Tomorrow|Ngày mai
Close side panel|Đóng panel bên
Indicator settings|Cài đặt chỉ báo
Active indicator settings|Cài đặt chỉ báo đang dùng
Chart Properties & Colors|Thuộc tính và màu biểu đồ
Close symbol search|Đóng tìm mã
Back to My scripts|Quay lại Script của tôi
Expand editor|Mở rộng trình soạn thảo
Restore editor|Thu gọn trình soạn thảo
Language preference|Tùy chọn ngôn ngữ
Chart settings|Cài đặt biểu đồ
Switch theme|Đổi giao diện sáng tối
Settings shortcut|Cài đặt · Chart Settings
Bar replay mode|Bar Replay Mode
Order type|Loại lệnh
Contracts|Hợp đồng
Order price|Giá lệnh
Pending orders|Lệnh chờ
History|Lịch sử
Account|Tài khoản
Available|Khả dụng
Unrealized P&L|PnL mở
Realized P&L|PnL đã chốt
Open demo account|Tạo tài khoản demo
Waiting for live price|Chờ giá live
Favourite tools|Công cụ yêu thích
Keep drawing tools open|Ghim thanh công cụ vẽ
Keep chart panels open|Ghim thanh bên phải
Cursor|Con trỏ
Trend line|Đường xu hướng
Order Block / Range box|Hộp Order Block / Range
Note|Ghi chú
Long / Short position|Vị thế Long / Short
Long Position|Vị thế Long
Short Position|Vị thế Short
Volume Profile|Hồ sơ khối lượng (Volume Profile)
Measure price and bars|Đo giá và số nến
Brush|Cọ vẽ
Vertical Line|Đường dọc
Vertical line|Đường dọc
Text wrap|Xuống dòng tự động
Anchor|Ghim vị trí
Levels line|Đường mức
Use one color|Dùng một màu
Reverse|Đảo ngược
Prices|Giá
Values|Giá trị
Percents|Phần trăm
Labels|Nhãn
Font size|Cỡ chữ
Text orientation|Hướng chữ
Horizontal|Ngang
Vertical|Dọc
Show time|Hiện thời gian
Top|Trên
Middle|Giữa
Bottom|Dưới
Close drawing settings|Đóng cài đặt hình vẽ
Bar index follows loaded candles; point timestamp is saved.|Bar index theo nến đang tải; thời gian của điểm được lưu cố định.
Value out of range.|Thông số vượt giới hạn.
Invalid Fib levels.|Fib levels không hợp lệ.
Invalid coordinates.|Tọa độ không hợp lệ.
Invalid bar index.|Bar không hợp lệ.
minimum must be ≤ maximum.|minimum phải ≤ maximum.
Short Position|Vị thế Short
Volume Profile|Hồ sơ khối lượng (Volume Profile)
Long Position|Vị thế Long
Unlock drawing before deleting.|Mở khóa bản vẽ trước khi xóa.
Copied drawing|Đã sao chép đối tượng
No data for this symbol/timeframe|Không có dữ liệu cho mã/khung này
No commands found|Không tìm thấy lệnh
Toggle light / dark theme|Đổi giao diện sáng tối
Watchlist|Theo dõi
Calendar|Lịch
Music|Nhạc
QT Mode · Toggle|QT Mode · Bật / Tắt
QT Mode · Settings (Quantaibay)|QT Mode · Cài đặt (Quantaibay)
source error|lỗi nguồn
cached data|dữ liệu đã lưu
waiting for source|chờ nguồn
Session closed|Nghỉ phiên
Favourite tools|Công cụ yêu thích
Music link|Link nhạc
Playback position|Vị trí phát
Play|Phát
Pause|Tạm dừng
Previous track|Bài trước
Next track|Bài tiếp
Archive|Lưu trữ
Restore|Khôi phục
Added|Đã thêm
Enter a valid price|Nhập giá hợp lệ
Price alert saved|Đã lưu cảnh báo giá
Create price alert button|Tạo cảnh báo
Enable sound in the TikTok player if it is muted.|Bật tiếng trong trình phát TikTok nếu đang bị tắt tiếng.
Tap Play in the TikTok player to start playback.|Bấm Phát trong trình phát TikTok để bắt đầu.
Press Play in Music to start TikTok audio.|Bấm Phát trong Music để nghe TikTok.
If the original post plays, you can share its tab audio here.|Nếu bài gốc phát được, bạn có thể chia sẻ âm thanh tab tại đây.
Mute|Tắt tiếng
Unmute|Bật tiếng
TikTok could not find this post. Check its link and visibility.|TikTok không tìm thấy bài này. Kiểm tra link và quyền xem.
Requesting a fresh TikTok player…|Đang yêu cầu trình phát TikTok mới…
TikTok could not play this post in the embedded player.|TikTok không phát được bài này trong khung nhúng.
Open the original post, or pick an audio file or an MP4 saved with TikTok’s Save video option.|Mở bài gốc, hoặc chọn tệp âm thanh hay MP4 đã lưu bằng nút Lưu video của TikTok.
Play saved video or audio|Nghe từ video hoặc tệp nhạc đã lưu
Try Play in the video. You can also play a saved MP4 or audio file here.|Thử bấm Phát trên video. Bạn cũng có thể nghe MP4 hoặc tệp âm thanh đã lưu ngay tại đây.
Press Play to start the local file.|Bấm Phát để nghe tệp đã chọn.
Open TikTok source tab|Mở tab nguồn TikTok
Listen to TikTok tab audio|Nghe âm thanh từ tab TikTok
Open Terminal in Chrome or Edge to share tab audio.|Mở Terminal bằng Chrome hoặc Edge để chia sẻ âm thanh từ tab.
Select the TikTok tab that is playing and enable Share tab audio.|Chọn tab TikTok đang phát và bật chia sẻ âm thanh của tab.
Tab audio was not shared. Open and play TikTok, then try again.|Chưa chia sẻ được tiếng. Mở và phát bài trên TikTok rồi thử lại.
Choose a browser tab and enable Share tab audio. Window or screen sharing cannot be used here.|Chọn một tab trình duyệt và bật chia sẻ âm thanh của tab.
Stop tab audio|Dừng chia sẻ âm thanh
TikTok tab audio|Âm thanh từ tab TikTok
Live audio|Âm thanh trực tiếp
Listening to the selected tab. Play or pause the video there, or use Play in Music to mute or resume it here.|Đang nghe tab đã chọn. Dùng nút Phát trong Music để tạm dừng hoặc nghe tiếp tại đây.
Press Play in Music to listen to the shared tab.|Bấm Phát trong Music để nghe tab đã chia sẻ.
Tab audio stopped.|Đã dừng chia sẻ âm thanh.
High|Cao
Medium|Vừa
Low|Thấp
Vietnamese|Tiếng Việt
Account|Tài khoản
New account|Tạo tài khoản mới
No simulation account yet|Chưa có tài khoản mô phỏng
Create demo account|Tạo tài khoản demo
Order type|Loại lệnh
Decrease quantity|Giảm hợp đồng
Increase quantity|Tăng hợp đồng
Contracts|Hợp đồng
contracts|hợp đồng
Enter order price|Nhập mức giá
Optional|Tùy chọn
Save replay|Lưu Replay
Demo account|Tài khoản mô phỏng
Select account|Chọn tài khoản
Skip confirmation|Bỏ qua xác nhận
Save changes|Lưu thay đổi
Cancel|Hủy
Confirm order|Xác nhận lệnh
Close order confirmation|Đóng xác nhận lệnh
Reference price|Giá tham chiếu
Order price|Giá đặt lệnh
Quantity|Khối lượng
Confirm buy|Xác nhận mua
Confirm sell|Xác nhận bán
Buy|Mua
Sell|Bán
buy|mua
sell|bán
Confirm|Xác nhận
Drag to move|Kéo để di chuyển
Move order confirmation|Di chuyển hộp xác nhận lệnh
Replay is not ready for trading.|Replay chưa sẵn sàng để giao dịch.
The selected chart is Live and outside Replay.|Biểu đồ đang chọn ở chế độ Live, ngoài phạm vi Replay.
This chart is outside Replay.|Chart này không nằm trong phạm vi Replay.
Waiting for a fresh live 1m quote; cached prices cannot fill orders.|Đang chờ giá live 1m; không dùng giá cache để khớp lệnh.
The account has changed.|Tài khoản đã đổi.
Pending order no longer exists.|Lệnh chờ không còn tồn tại.
Create or select a demo account first.|Tạo/chọn tài khoản demo trước.
The account or chart has changed.|Tài khoản hoặc chart đã đổi.
The account or chart changed; price change discarded.|Tài khoản hoặc chart đã đổi; bỏ thay đổi giá.
Position no longer exists.|Vị thế không còn tồn tại.
Edit order|Sửa lệnh
Outside Replay|Ngoài Replay
Waiting for Replay bars|Chờ nến Replay
Waiting for live price|Chờ giá live
Notional|Giá trị
Enter a new Stop Loss or Take Profit level.|Nhập mức Stop Loss hoặc Take Profit mới.
Choose quantity and price to calculate risk.|Chọn khối lượng & mức giá để tính rủi ro.
Fills at Replay 1m closes · Separate account|Khớp theo giá đóng nến 1m Replay · Tài khoản độc lập
Fills at observed Last · No fees or slippage|Khớp theo giá Last trực tiếp · Không tính phí & trượt giá
Close at Replay price|Đóng theo giá Replay
Close at live price|Đóng theo giá live
No accounts yet|Chưa có tài khoản
Unrealized P&L|PnL mở
Realized|Đã chốt
No open positions|Không có vị thế đang mở
No pending orders|Không có lệnh chờ khớp
No trading history yet|Chưa có lịch sử giao dịch
Time|Thời gian
Symbol|Mã
Status|Trạng thái
Side|Chiều
Qty|HĐ
Price|Giá
P&L / Reason|PnL / Lý do
Entry price|Giá vào
Type|Loại
Place order|Đặt lệnh
Filled|Đã khớp
Closed|Đã đóng
Canceled|Đã hủy
Edit SL/TP|Sửa SL/TP
Rejected|Từ chối
Reverse|Đảo chiều
Manual close|Đóng tay
Edit|Sửa
Close|Đóng
Showing the latest 200 trades · Use CSV to download all.|Hiển thị 200 giao dịch gần nhất · Nhấn CSV để tải toàn bộ.
Close simulated position|Đóng vị thế mô phỏng
Quantity|Số lượng
Drag to amend|Kéo để sửa
Delete|Xóa
Drag up/down to set TP/SL · Click to edit position|Kéo lên/xuống để đặt TP/SL · Bấm để sửa vị thế
Close position now (1-tap)|Đóng vị thế ngay (1-click)
Close position|Đóng vị thế
Reverse position|Đảo chiều vị thế
Drag to amend pending order price|Kéo để sửa giá lệnh chờ
Cancel pending order|Hủy lệnh chờ
Account could not be saved. No changes were applied.|Không lưu được tài khoản. Thao tác chưa được áp dụng.
Invalid name or balance.|Tên hoặc balance không hợp lệ.
Account does not exist.|Tài khoản không tồn tại.
No fresh live price is available for simulated fills.|Không có giá live mới để mô phỏng khớp lệnh.
 is invalid.| không hợp lệ.
 must follow tick size | phải theo bước giá 
SL/TP is on the wrong side of the reference price.|SL/TP nằm sai phía giá tham chiếu.
Invalid order.|Lệnh không hợp lệ.
Contract specifications are not available from TradingView.|Chưa có thông số hợp đồng từ TradingView.
Order price|Giá lệnh
Buy Stop must be above the current price; Sell Stop must be below.|Buy Stop phải cao hơn giá hiện tại; Sell Stop phải thấp hơn.
Saved account data is invalid; check it before trading.|Thông số tài khoản đã lưu không hợp lệ; giữ dữ liệu và kiểm tra trước khi giao dịch.
Invalid close quantity.|Số lượng đóng không hợp lệ.
No events today match the selected filters.|Hôm nay không có tin phù hợp với bộ lọc.
Today's calendar could not be loaded.|Chưa tải được lịch tin hôm nay.
Next-session note:|Lưu ý phiên kế tiếp:
Before news|Trước tin
After news|Sau tin
NFP week|Tuần NFP
NY session|Phiên NY
08:30 ET event|Tin 08:30 ET
New York morning PMI|Tin PMI phiên sáng NY
NFP release week|Tuần công bố NFP
CPI release day|Ngày công bố CPI
Business day before CPI|Ngày làm việc trước CPI
PPI release day|Ngày công bố PPI
Business day before FOMC|Ngày làm việc trước FOMC
Business day after FOMC|Ngày làm việc sau FOMC
FOMC day|Ngày FOMC
Fed Chair speech day|Ngày Fed Chair phát biểu
Business day before the speech|Ngày làm việc trước phát biểu
Previous track|Bài trước
Rewind 10 seconds|Lùi 10 giây
Play / Pause|Phát / Tạm dừng
Forward 10 seconds|Tua nhanh 10 giây
Next track|Bài tiếp
Expand player|Mở rộng trình phát
Minimize player to floating window|Thu nhỏ trình phát thành cửa sổ nổi
Shortened link|Link rút gọn
Open the preview through localhost to resolve shortened links, or paste the full original URL.|Mở bản preview qua localhost để tải link rút gọn, hoặc mở link gốc rồi dán URL đầy đủ.
Use Play in the player or open the original link.|Dùng nút Play trong trình phát hoặc mở link gốc.
Open Trading Terminal through localhost to play YouTube in the app.|Mở Trading Terminal qua localhost để phát YouTube trong ứng dụng.
YouTube Mix (RD...) cannot be embedded as a playlist; playing this video.|YouTube Mix (RD...) không hỗ trợ nhúng playlist; đang phát video này.
YouTube could not identify the embedding page. Open the original link or use localhost.|YouTube không nhận được trang nhúng. Hãy mở link gốc hoặc dùng bản localhost.
This video cannot play in the embedded player. Open the original link.|Video này không phát được trong trình phát nhúng. Hãy mở link gốc.
Metadata expired; playback status is controlled by the player.|Metadata quá hạn; trạng thái phát do player quyết định.
Watchlist|Theo dõi
Price alerts|Cảnh báo giá
Watchlist|Danh sách theo dõi
WTI crude oil|Dầu WTI
Last price|Giá cuối
Price source · TradingView|Nguồn giá · TradingView
Waiting for price data|Đang chờ dữ liệu giá
Click to use the current market price|Bấm để điền giá thị trường hiện tại
Open detailed alert dialog (Alt + A)|Mở hộp thoại chi tiết (Alt + A)
Crossing|Cắt qua
Above|Vượt lên
Below|Giảm xuống
Enter alert price…|Nhập mức giá cảnh báo…
+ Add alert|+ Đặt báo
Current|Hiện tại
Clear all triggered alerts|Xóa toàn bộ cảnh báo đã khớp
Clear triggered|Dọn đã khớp
Click to edit alert|Bấm để chỉnh sửa cảnh báo
Triggered|Đã khớp
Watching|Đang canh
Rearm this alert|Bật canh lại cảnh báo này
Delete alert|Xóa cảnh báo
No alerts in this view|Không có cảnh báo ở mục này
No price alerts yet|Chưa có cảnh báo giá
Current price|Giá hiện tại
Save alert|Lưu cảnh báo
Set alert|Đặt Cảnh Báo
Edit price alert|Chỉnh cảnh báo giá
Create price alert|Tạo cảnh báo giá
Alert changed; drag discarded.|Alert đã đổi; bỏ thao tác kéo.
Enter a valid price|Nhập giá hợp lệ
The alert was deleted.|Alert đã bị xóa.
Price alert saved|Đã lưu cảnh báo giá
Price alert rearmed|Đã bật lại cảnh báo giá
Switch to dark|Chuyển sang tối
Switch to light|Chuyển sang sáng
No copied object yet.|Chưa có đối tượng đã sao chép.
Paper Trading is not ready.|Paper Trading chưa sẵn sàng.
Drawings are locked|Bản vẽ đang bị khóa
Load an indicator before opening settings.|Nạp indicator trước khi mở setting.
This script has no inputs. Open the editor to change the code.|Script này không khai báo inputs. Mở editor để sửa mã.
Not supported yet|Chưa hỗ trợ
No indicator yet|Chưa có indicator
Loading script…|Đang nạp script…
Waiting for data|Đang chờ dữ liệu
Indicator worker failed|Indicator worker bị lỗi
Loaded · Waiting for/calculating data…|Đã nạp · Đang chờ/tính dữ liệu…
Enter a template name.|Nhập tên template.
Template name must be 64 characters or fewer.|Tên template tối đa 64 ký tự.
Invalid template name.|Tên template không hợp lệ.
Chart template could not be saved.|Không lưu được chart template.
Drawing template could not be saved.|Không lưu được drawing template.
No saved templates yet|Chưa có template đã lưu
Invalid price or tick.|Giá hoặc tick không hợp lệ.
Drag to change price · Click to edit alert|Kéo để đổi giá · Bấm để chỉnh alert
Replay account could not be saved.|Không lưu được tài khoản Replay.
Invalid Replay clock.|Đồng hồ Replay không hợp lệ.
QT settings groups|Nhóm cài đặt QT
Search results|Kết quả tìm kiếm
No matching settings found.|Không tìm thấy cài đặt phù hợp.
Double-click to edit Cycle Table settings|Double-click để chỉnh cài đặt Cycle Table
QT Mode (Quantaibay Auto) — Click to toggle|QT Mode (Quantaibay Auto) — Bấm để Bật / Tắt
Connecting to TradingView|Đang kết nối TradingView
Backend is unavailable|Không kết nối được backend
Old backend on this port; run start_terminal.bat again.|Backend cũ ở cổng này; chạy lại start_terminal.bat.
Old backend; restart the server with start_terminal.bat.|Backend cũ; khởi động lại server từ start_terminal.bat.
Restart TradingView Desktop and reload all source data?|Tắt và bật lại TradingView Desktop để tải lại dữ liệu từ đầu?
Confirm data reload|Xác nhận tải lại dữ liệu
Reload|Tải lại
Restarting TradingView Desktop…|Đang tắt và mở lại TradingView Desktop…
Cursor|Con trỏ
Trend line|Đường xu hướng
Horizontal line|Đường ngang
Vertical line|Đường dọc
Order Block / Range box|Hộp Order Block / Range
Note|Ghi chú
Long position|Vị thế Long
Short position|Vị thế Short
Measure price and bars|Đo giá và số nến
Brush|Cọ vẽ
pinned|đã ghim
Error:|Lỗi:
Resize freely from the top-left corner|Kéo góc trên-trái để phóng to / thu nhỏ tự do
Resize freely from the top-right corner|Kéo góc trên-phải để phóng to / thu nhỏ tự do
Resize freely from the bottom-left corner|Kéo góc dưới-trái để phóng to / thu nhỏ tự do
Resize freely from the bottom-right corner|Kéo góc dưới-phải để phóng to / thu nhỏ tự do
Drag the top edge to resize height|Kéo cạnh trên để chỉnh chiều cao
Drag the bottom edge to resize height|Kéo cạnh dưới để chỉnh chiều cao
Drag the left edge to resize width|Kéo cạnh trái để chỉnh chiều rộng
Drag the right edge to resize width|Kéo cạnh phải để chỉnh chiều rộng
Observed Last from source, not bid/ask|Giá last từ nguồn, không phải bid/ask
Click to search / Change symbol (NQ1!, ES1!, YM1!, RTY1!)|Click để tìm kiếm / Đổi mã (NQ1!, ES1!, YM1!, RTY1!)
Include RTY (4-Asset SSMT)|Bao gồm RTY (SSMT 4 asset)
Auto SSMT correlation|Tương quan SSMT tự động
ON = 4-asset SSMT (NQ/ES/YM/RTY). OFF = classic 3-asset SSMT (NQ/ES/YM).|Bật = tính SSMT 4 asset (NQ/ES/YM/RTY). Tắt = chỉ tính 3 asset (NQ/ES/YM).
Reload chart data from the beginning|Bấm để tải lại dữ liệu biểu đồ từ đầu
Change timezone|Đổi múi giờ
Draw Order Block / Range Box (Alt + B)|Vẽ Box Order Block / Range (Alt + B)
Measure price range and bars (Shift + Click)|Thước đo khoảng giá & số nến (Shift + Click)
Lock drawings|Khóa bản vẽ
Show/hide drawings|Ẩn/hiện bản vẽ
Delete all drawings (Delete key)|Xóa toàn bộ hình vẽ (Phím Delete)
Simulated fills use observed Last prices; this is not a live broker.|Giá khớp mô phỏng dùng giá last quan sát được; không phải broker thật.
AUTO uses each chart's symbol (NQ/ES/YM) and the other two as SSMT peers. Select a specific symbol to match the original Pine setup.|AUTO tự lấy mã của từng chart (NQ/ES/YM) và gán 2 mã còn lại làm peer SSMT. Chọn mã cụ thể nếu muốn cố định như Pine gốc.
Asset 2 (SSMT with AUTO off)|Asset 2 (SSMT khi tắt AUTO)
Asset 3 (SSMT with AUTO off)|Asset 3 (SSMT khi tắt AUTO)
Micro 22m30s quarters cross bars :22/:52/:07/:37. Mid/Close uses the bar midpoint/close (time + 30s) to align M1 Q2/Q4 boundaries and avoid a one-bar shift.|Chu kỳ Micro 22m30s cắt giữa nến :22/:52/:07/:37. Mid/Close dùng tâm/đóng nến (time + 30s) khớp vạch Q2/Q4 trên M1, sửa lỗi lệch 1 nến do chỉ lấy time mở nến.
v5 · preview|v5 · vùng thử
Open Rectangle/Fib/Position preview|Mở trang thử Rectangle/Fib/Position
TradingView currently blocks custom 12h intervals; other charts continue updating.|Nguồn TradingView hiện chặn custom interval 12h; các chart khác vẫn cập nhật.
symbols|mã
Native data timeframe is unavailable|Khung dữ liệu không hỗ trợ native
Run start_terminal.bat to open http://localhost:3000|Hãy chạy start_terminal.bat để mở qua http://localhost:3000
index.html is opened directly (file://). Run start_terminal.bat to open http://localhost:3000.|Đang mở trực tiếp file index.html (file://). Hãy chạy start_terminal.bat để mở http://localhost:3000.
↗ Above ≥|↗ Vượt ≥
Pine Editor requires Pine Script v6 (or a JS QT module): add //@version=6 at the beginning.|Pine Editor chỉ nhận Pine Script v6 (hoặc JS QT module): thêm //@version=6 ở đầu file.
The script requires indicator(). Strategies and libraries cannot be added to this chart.|Script cần declaration indicator(). Strategy và library không thể thêm vào chart này.
Paste indicator code before saving.|Dán code indicator trước khi lưu.
The browser blocks Web Workers on this protocol (|Trình duyệt chặn Web Worker trên giao thức hiện tại (
). Open http://localhost:3000.|). Hãy mở qua http://localhost:3000.
Loaded · Waiting for/calculating data…|Đã nạp · đang chờ/tính dữ liệu…
Indicator exceeds 30 series / 2000 drawings.|Indicator vượt giới hạn 30 series / 2000 hình.
Indicator exceeds 300,000 plot points.|Indicator vượt giới hạn 300.000 plot points.
Unsupported series or invalid data.|Series chưa hỗ trợ hoặc dữ liệu không hợp lệ.
Series times must increase and values must be finite.|Series phải có time tăng dần và value hữu hạn.
Invalid indicator candle color.|Màu nến indicator không hợp lệ.
Invalid indicator drawing.|Hình indicator không hợp lệ.
Drawing has no endpoint.|Hình thiếu điểm kết thúc.
Invalid indicator table.|Bảng indicator không hợp lệ.
Too many Pine paint layers.|Quá nhiều Pine paint layers.
Pine paint exceeds 200,000 points.|Pine paint vượt 200.000 points.
Unsupported Pine paint type.|Pine paint type chưa hỗ trợ.
Script requires function calculate(bars, context) or const indicator = { calculate }.|Script cần function calculate(bars, context) hoặc const indicator = { calculate }.
Indicator must return {series, drawings, tables}.|Indicator phải trả về {series, drawings, tables}.
Triggered|Khớp
Charts no longer share a data range. Select Current chart for independent Replay.|Các chart không còn khoảng dữ liệu chung. Chọn Current chart để Replay riêng.
to start|tới đầu
no more loaded bars|hết nến đã tải
charts|các chart
Charts do not share a data range. Select Current chart in the Replay menu.|Các chart chưa có khoảng dữ liệu chung. Bạn có thể chọn Current chart trong menu Replay.
No shared closed-bar data for Replay|Chưa có dữ liệu đóng nến chung để phát Replay
This point is outside the selected chart's closed-bar range|Mốc này nằm ngoài khoảng nến đã đóng của chart được chọn
Shared loaded data:|Dữ liệu chung đã tải:
touched|chạm
Alert created|Đã đặt cảnh báo
Invalid data:|Dữ liệu không hợp lệ:
Invalid value:|Giá trị không hợp lệ:
Invalid value at|Giá trị không hợp lệ ở
watching|đang canh
triggered|đã khớp
All|Tất cả
Script initialization exceeded|Script khởi tạo quá
seconds; stopped, code is still saved.|giây; đã dừng, code vẫn được lưu.
Indicator calculation exceeded|Tính indicator quá
seconds; stopped. The script is still saved.|giây; đã dừng. Script vẫn được lưu.
calculate|tính
render dispatch|gửi vẽ
bars|nến
Partial closing is available.|Có thể đóng một phần.
Partial closing is available|Có thể đóng một phần
Could not save|Không lưu được
Change timeframe|Đổi khung thời gian
Change interval|Đổi khung
Close quantity|Số hợp đồng đóng
Cancel closing position|Hủy đóng vị thế
Symbol search results|Kết quả tìm mã
Waiting for live price|Đang chờ giá live
Waiting for live tape|Đang chờ dữ liệu khớp lệnh
Waiting for live CVD tape|Đang chờ dữ liệu CVD trực tiếp
Scroll to latest bars for live CVD|Kéo về nến mới nhất để xem CVD
Waiting for live Delta tape|Đang chờ dữ liệu Delta trực tiếp
Scroll to latest bars for live Delta|Kéo về nến mới nhất để xem Delta
Close Time & Sales|Đóng Time & Sales
Size|Khối lượng
Price alert|Cảnh báo giá
Paper trading|Giao dịch mô phỏng
Sound is disabled in Settings|Âm báo đang tắt trong Cài đặt
Unable to load alert sound in Settings|Không tải được âm báo trong Cài đặt
Tap anywhere to allow alert audio|Chạm vào màn hình để bật âm báo
Alarm repeats until stopped|Chuông lặp lại cho đến khi tắt
Order Ticket|Phiếu lệnh
Studies & Overlays|Chỉ báo & lớp phủ
Drawing & Replay|Công cụ vẽ & Replay
Futures Watchlist|Danh mục hợp đồng
Position sizer|Tính khối lượng
Risk ($)|Rủi ro ($)
Stop (ticks)|Cắt lỗ (ticks)
Attach SL/TP|Đính kèm SL/TP
Set size|Áp dụng
Calculates contracts from dollar risk and stop distance|Tính số hợp đồng theo mức rủi ro và khoảng cắt lỗ
Flatten all|Đóng tất cả
Cancel orders|Hủy lệnh chờ
Tap again|Chạm lần nữa
Chart display|Hiển thị biểu đồ
Bar replay|Phát lại nến
Dark|Tối
Light|Sáng
Scroll to latest bar|Về nến mới nhất
Home Screen app|Ứng dụng màn hình chính
Install App|Cài ứng dụng
Open QT fullscreen from Safari Home Screen|Mở QT toàn màn hình từ màn hình chính Safari
Guide|Hướng dẫn
Replay and layout|Replay và bố cục
Sync on|Đồng bộ bật
Sync off|Đồng bộ tắt
Single chart|1 biểu đồ
Split 2 charts|Chia 2 biểu đồ
Quick bar|Thanh nhanh
Quick bar on|Thanh nhanh bật
Quick bar off|Thanh nhanh tắt
Filter symbol or exchange|Lọc mã hoặc sàn
Indices|Chỉ số
Metals|Kim loại
Rates|Lãi suất
FX|Ngoại hối
No matching instruments|Không có mã phù hợp
Add alert|Thêm cảnh báo
No active price alerts|Chưa có cảnh báo giá
Active|Đang canh
Re-arm|Bật lại
Install fullscreen on iOS|Cài toàn màn hình trên iOS
Add QT to your Home Screen in Safari for standalone mode|Thêm QT vào màn hình chính từ Safari để chạy độc lập
Steps|Các bước
Install QT on Home Screen|Cài QT ra màn hình chính
Add to Home Screen|Thêm vào Màn hình chính
Run QT as a fullscreen standalone app on iPhone without Safari toolbars|Chạy QT toàn màn hình trên iPhone không vướng thanh Safari
Tap Share|Chạm Chia sẻ
Open the Share button in Safari's bottom toolbar|Mở nút Chia sẻ ở thanh dưới Safari
Scroll the share sheet and select Add to Home Screen|Cuộn bảng chia sẻ và chọn Thêm vào Màn hình chính
Tap Add|Chạm Thêm
Launch QT directly from the new icon on your Home Screen|Mở QT trực tiếp từ biểu tượng mới trên màn hình chính
Got it|Đã hiểu
Order bar|Thanh đặt lệnh
Trade|Giao dịch
Studies|Chỉ báo
Draw|Vẽ
Markets|Thị trường
Full|Toàn phần
Half|Thu gọn
Pick on chart|Chọn trên biểu đồ
Take partial|Chốt một phần
1-tap trade|Lệnh 1 chạm
Mobile Appearance|Giao diện di động
QT Carbon Dark|QT Carbon Dark
Matte carbon surface for night sessions|Nền carbon trầm cho phiên đêm
QT Clean Light|QT Clean Light
Daylight surface with hairline grid|Nền sáng rõ với lưới mảnh
Color and Style|Màu sắc và kiểu nét
Done|Xong
Bracket Long|Khung lệnh Long
Bracket Short|Khung lệnh Short
Set price alert|Đặt cảnh báo giá
Paste drawing|Dán hình vẽ
Reset chart view|Đặt lại khung nhìn
Style and coordinates|Kiểu nét và tọa độ
Edit label text|Sửa chữ nhãn
Clone drawing|Nhân bản hình vẽ
Copy drawing|Sao chép hình vẽ
Lock drawing|Khóa hình vẽ
Unlock drawing|Mở khóa hình vẽ
Delete drawing|Xóa hình vẽ
Copied drawing|Đã sao chép hình vẽ
Chart quick actions|Thao tác nhanh biểu đồ
Decrease quantity|Giảm số lượng
Increase quantity|Tăng số lượng
Split TPO profile here|Tách TPO profile tại đây
Merge with previous profile|Gộp với profile trước
Reset TPO merges and splits|Đặt lại các lần gộp/tách TPO
Activate chart pane|Chọn khung biểu đồ
Toggle QT Cycles table|Đóng/mở bảng chu kỳ QT
Symbol / Type|Mã / Loại
Quantaibay Auto|Quantaibay Auto
Cycles, TrueOpen, SSMT, PSP, SMTF and QS levels|Chu kỳ, TrueOpen, SSMT, PSP, SMTF và các mức QS
Orderflow & GEX|Orderflow & GEX
Two-column footprint, CVD, Delta and gamma walls|Footprint hai cột, CVD, Delta và tường gamma
Goldbach Range|Goldbach Range
New York 6 to 9 AM range and CB MOR levels|Biên độ 6–9h sáng New York và mức CB MOR
Equinox Profile|Equinox Profile
Session volume profile, POC, value area and HTF|Volume profile phiên, POC, vùng giá trị và HTF
Crosshair|Con trỏ
Trendline|Đường xu hướng
H-Ray|Tia ngang
H-Line|Đường ngang
Order Box|Hộp vùng giá
Fibonacci|Fibonacci
Long R/R|Tỷ lệ Long
Short R/R|Tỷ lệ Short
Fixed VP|VP cố định
Measure|Thước đo
Magnet|Nam châm
Lock|Khóa
Hide|Ẩn
Clear All|Xóa hết
Tap OK to save and reload in the selected language|Chạm OK để lưu và tải lại bằng ngôn ngữ đã chọn
Previous bar|Nến trước
Balance|Số dư
Equity|Vốn ròng
Qty / Entry|KL / Giá vào
Qty / Price|KL / Giá đặt
available|khả dụng
Disable all|Tắt hết
Enable all|Bật hết
Auto-hide LTF cycles on HTF|Tự động ẩn cycle nhỏ khi lên HTF
M5 hides Micro, M15 hides 90M, H1 hides Daily, H4 hides Weekly to keep pane clean.|M5 ẩn Micro, M15 ẩn 90M, H1 ẩn Daily, H4 ẩn Weekly để không rối pane.
Reduce digital root to 3, 6, 9|Rút gọn tổng 3, 6, 9
Mode: Only Sum|Mode: Only Sum (chỉ hiện tổng)
Friday = 0|Thứ 6 = 0
Skip weekend (Fri 18:00 -> Sun 18:00)|Bỏ qua cuối tuần (Fri 18:00 -> Sun 18:00)
Auto-fill visible history|Tự động lấp đầy quá khứ theo màn hình
Max past hours (Nano)|Tối đa quá khứ (giờ) Nano
Future trading hours (Nano)|Tương lai (giờ giao dịch) Nano
Max past hours (Micro/90M)|Tối đa quá khứ (giờ) Micro/90M
Future trading hours (Micro/90M)|Tương lai (giờ giao dịch) Micro/90M
Past days (Daily/Weekly)|Quá khứ (ngày) Daily/Weekly
Future days (Daily/Weekly)|Tương lai (ngày) Daily/Weekly
Highlight chains (111, 222, 333, 444)|Đánh dấu màu Chain (111, 222, 333, 444)
Vertical color band in pane|Cột màu dọc trong Pane
Project vertical band onto main chart|Chiếu cột màu dọc lên Chart chính
Column transparency (50-98)|Độ trong suốt cột màu (50-98)
Chain cell transparency (0-90)|Độ trong suốt ô Chain (0-90)
Show labels|Hiện nhãn?
Auto border and text color|Tự động màu viền/chữ?
Manual border and text color|Màu viền/chữ thủ công
PSP only renders when chart timeframe is greater than or equal to the selected timeframe.|PSP chỉ hiển thị khi timeframe chart lớn hơn hoặc bằng timeframe được chọn.
Right - inline|Phải - ngang đường
Right - above line|Phải - trên đường
Right - below line|Phải - dưới đường
Left - above line|Trái - trên đường
Regular|Thường
Bold|Đậm
Italic|Nghiêng
Bold + Italic|Đậm + Nghiêng
Follow line color|Theo màu đường
Custom|Tuỳ chọn
None|Không
end of history|hết dữ liệu
Account name already exists. Choose another name|Tên tài khoản đã tồn tại. Vui lòng đặt tên khác.
Charts have no overlapping date range. Select Single chart to replay individually|Các chart không còn khoảng dữ liệu chung. Chọn Single chart để Replay riêng.
Charts have no overlapping date range yet. Select Single chart on the Replay bar|Các chart chưa có khoảng dữ liệu chung. Bạn có thể chọn Single chart trên thanh Replay.
Loading next bars for Replay|Đang tải thêm nến kế tiếp cho Replay...
Loading older bars for Replay|Đang tải thêm nến cũ hơn cho Replay...`.split('\n').map(line=>line.split('|'));
  const labels=new Map();
  for(const pair of pairs)for(const label of pair)labels.set(label,pair[language==='vi'?1:0]);
  labels.set('Open P&L',language==='vi'?'PnL mở':'Open P&L');
  labels.set('Ok','OK');
  labels.set('Drawings are locked!',language==='vi'?'Bản vẽ đang bị khóa':'Drawings are locked');
  labels.set('Bản vẽ đang bị khóa!',language==='vi'?'Bản vẽ đang bị khóa':'Drawings are locked');
  const vietnamese=/[ĂăÂâĐđÊêÔôƠơƯưÀÁÃÈÉÌÍÒÓÕÙÚÝàáãèéìíòóõùúý\u1ea0-\u1ef9]/;
  const fragments=pairs.filter(pair=>pair.length===2&&vietnamese.test(pair[1])).sort((a,b)=>b[1].length-a[1].length);
  const text=value=>{
    if(typeof value!=='string')return value;
    if(labels.has(value))return labels.get(value);
    if(language!=='en'||!vietnamese.test(value))return value;
    let result=value;
    for(const [en,vi] of fragments)if(result.includes(vi))result=result.split(vi).join(en);
    return result;
  };
  const replace=value=>value.trim()?value.replace(value.trim(),text(value.trim())):value;
  const excluded='script,style,pre,textarea,code,[contenteditable],.indicator-tables,[data-no-translate],[data-order-type="stop"],#order-type,.poc-type,.paper-order-type';
  function translateNode(node){
    if(node.parentElement?.closest(excluded))return;
    const value=replace(node.data);if(value!==node.data)node.data=value;
  }
  function markup(root){
    if(root.nodeType===3){translateNode(root);return;}
    if(root.nodeType!==1||root.closest(excluded))return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{
      acceptNode:node=>node.parentElement?.closest(excluded)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT
    });
    for(let node=walker.nextNode();node;node=walker.nextNode()){
      const option=node.parentElement?.closest('option');
      if(option&&!option.hasAttribute('value'))option.value=option.value;
      translateNode(node);
    }
    for(const node of [root,...root.querySelectorAll('[title],[aria-label],[placeholder]')]){
      if(node.closest(excluded))continue;
      for(const attr of ['title','aria-label','placeholder'])if(node.hasAttribute(attr)){
        const current=node.getAttribute(attr),value=replace(current);
        if(value!==current)node.setAttribute(attr,value);
      }
    }
  }
  const highFreqSelector='.chart-wrapper,#connection-ping,#connection-status,.paper-order-tag,#paper-pnl-strip';
  const isHighFreq=node=>{
    const el=node?.nodeType===1?node:node?.parentElement;
    return !!(el&&el.closest?.(highFreqSelector));
  };
  const lastTranslatedAttr=new WeakMap();
  const translateSingleAttr=(el,attr)=>{
    if(!el||el.nodeType!==1||!attr||el.closest?.(excluded)||isHighFreq(el))return;
    if(!el.hasAttribute(attr))return;
    const current=el.getAttribute(attr);
    let cache=lastTranslatedAttr.get(el);
    if(cache&&cache[attr]===current)return;
    const value=replace(current);
    if(!cache){cache={};lastTranslatedAttr.set(el,cache);}
    cache[attr]=value;
    if(value!==current)el.setAttribute(attr,value);
  };
  if(typeof MutationObserver!=='undefined'){
    const pendingText=new Set();
    const pendingAttrs=new Map();
    const pendingNodes=new Set();
    let rafId=0;
    const flushMutations=()=>{
      rafId=0;
      for(const node of pendingText)translateNode(node);
      pendingText.clear();
      for(const [el,attrs] of pendingAttrs){
        for(const attr of attrs)translateSingleAttr(el,attr);
      }
      pendingAttrs.clear();
      for(const node of pendingNodes)markup(node);
      pendingNodes.clear();
    };
    new MutationObserver(records=>{
      let dirty=false;
      for(const record of records){
        if(isHighFreq(record.target))continue;
        if(record.type==='characterData'){
          pendingText.add(record.target);
          dirty=true;
        }else if(record.type==='attributes'){
          const el=record.target,attr=record.attributeName;
          if(el&&attr){
            const cache=lastTranslatedAttr.get(el);
            if(cache&&cache[attr]===el.getAttribute(attr))continue;
            let set=pendingAttrs.get(el);
            if(!set){set=new Set();pendingAttrs.set(el,set);}
            set.add(attr);
            dirty=true;
          }
        }else{
          for(const node of record.addedNodes){
            if(!isHighFreq(node)){pendingNodes.add(node);dirty=true;}
          }
        }
      }
      if(!dirty)return;
      if(typeof requestAnimationFrame==='function'){
        if(!rafId)rafId=requestAnimationFrame(flushMutations);
      }else{
        flushMutations();
      }
    }).observe(document.querySelector('qt-body') || document.createElement('div'),{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder']});
  }
  const _qtBody = document.querySelector('qt-body');
  if (_qtBody) markup(_qtBody);
  return {language,text,markup,save:next=>['en','vi'].includes(next)&&Workspace.write(key,next)};
})();
const ui=TerminalLanguage.text;


/* App chrome themes; chart/candle colors remain controlled by Chart Settings. */
window.TerminalThemes = (() => {
  function luminance(background) {
    const [red, green, blue] = background.slice(1).match(/../g).map(hex => {
      const channel = parseInt(hex, 16) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
  }

  function contrastingInk(background) {
    return luminance(background) > 0.179 ? '#000' : '#fff';
  }

  const make = (id,name,mode,chrome,well,panel,text,muted,accent,secondary=muted) => {
    const dark=mode==='dark';
    const surface=luminance(chrome);
    const readable=(color,fallback)=>{
      const ink=luminance(color);
      return (Math.max(ink,surface)+.05)/(Math.min(ink,surface)+.05)>=4.5?color:fallback;
    };
    const pnlInk=readable(text,contrastingInk(chrome));
    const ok=dark?'#4ade80':'#15803d';
    return {id,name,mode,colors:{chrome,well,panel,text,muted,accent,
      'chrome-well':well,'bg':chrome,'glass':panel,'glass2':dark?'rgba(255,255,255,.07)':'rgba(0,0,0,.055)',
      'trade-buy-ink':contrastingInk(accent),
      'trade-sell-bg':secondary,
      'trade-sell-ink':contrastingInk(secondary),
      line:dark?'rgba(255,255,255,.13)':'rgba(20,25,35,.14)','accent-ink':dark?'#101114':'#fff',ok,
      'pnl-ink':pnlInk,'pnl-gain-ink':readable(ok,pnlInk),
      'pnl-loss-ink':readable(surface>.179?'#861f2b':'#ffa29d',pnlInk)},
      swatches:[accent,panel,text]};
  };
  const originalThemes = [
    make('dark','Dark','dark','#111318','#0b0d11','rgba(26,29,35,.94)','#eef1f6','#9ca5b3','#8aa5ff'),
    make('light','Light','light','#f4f4f5','#ececef','rgba(255,255,255,.94)','#18181b','#71717a','#2563eb'),
    make('8008','8008','dark','#20232a','#181b21','rgba(42,46,55,.95)','#e6e9ef','#aab2c0','#ed4b7a'),
    make('9009','9009','light','#efeee8','#e7e6df','rgba(255,255,255,.94)','#171717','#77766f','#111111'),
    make('80s-after-dark','80s after dark','dark','#17172a','#10101e','rgba(31,31,55,.95)','#f0e7ff','#aaa1c5','#f08dc9'),
    make('aether','aether','dark','#171824','#0f1119','rgba(27,30,40,.95)','#e9d8eb','#a99bad','#d78bd1'),
    make('alpine','alpine','dark','#565465','#454453','rgba(75,73,91,.95)','#f3f1f8','#cbc7d4','#9a95ad'),
    make('aurora','aurora','dark','#10202a','#0a171e','rgba(15,39,48,.95)','#e8faf6','#96b5b3','#00d99c'),
    make('beach','beach','light','#f8eab7','#eee0a9','rgba(255,250,223,.95)','#34494a','#758a79','#93c3b3'),
    make('bento','bento','dark','#263448','#1b2736','rgba(37,51,69,.95)','#eef2f7','#a9b6c5','#ff7296'),
    make('blue-dolphin','blue dolphin','dark','#073d50','#062f3f','rgba(7,52,68,.96)','#daf6ff','#80b8c6','#54d9f1'),
    make('blueberry-dark','blueberry dark','dark','#202a3c','#172132','rgba(31,43,61,.96)','#dce8f6','#9dafc7','#8cbcff'),
    make('blueberry-light','blueberry light','light','#e9edf7','#dce3f1','rgba(249,250,255,.96)','#303b51','#708097','#54709a'),
    make('breeze','breeze','light','#eadacb','#dfcdbc','rgba(248,238,228,.96)','#302c33','#756c70','#8063ac'),
    make('catppuccin','catppuccin','dark','#242438','#191927','rgba(37,37,58,.96)','#e8e2f2','#aaa6c1','#cba6f7'),
    make('cyberspace','cyberspace','dark','#14211d','#0b1713','rgba(19,34,28,.96)','#dbf6e8','#8fac9c','#00d68f'),
    make('dracula','dracula','dark','#282a36','#1e202b','rgba(43,45,59,.96)','#f1f1f4','#a9a9ba','#bd93f9'),
    make('github','github','dark','#20242b','#171a20','rgba(32,37,45,.96)','#e6edf3','#a3acb7','#2da44e'),
    make('gruvbox-dark','gruvbox dark','dark','#282828','#1d2021','rgba(40,40,40,.96)','#ebdbb2','#bdae93','#fabd2f'),
    make('gruvbox-light','gruvbox light','light','#f2e7bd','#e9ddaF','rgba(250,243,218,.96)','#3c3836','#7c6f64','#689d6a'),
    make('iceberg-dark','iceberg dark','dark','#1c202b','#131720','rgba(32,37,49,.96)','#d4dbea','#919db2','#83a2d3'),
    make('iceberg-light','iceberg light','light','#e8ebf2','#dce1eb','rgba(247,248,252,.96)','#343c4f','#778196','#315b9a'),
    make('matrix','matrix','dark','#080d09','#030805','rgba(8,17,10,.97)','#d8f5dc','#6ea477','#00e500'),
    make('nord','nord','dark','#2e3440','#252a34','rgba(46,52,64,.96)','#eceff4','#a7b1c2','#88c0d0'),
    make('nord-light','nord light','light','#e7ebf1','#dce2e9','rgba(248,250,252,.96)','#354052','#748196','#5e81ac'),
    make('rose-pine-moon','rose pine moon','dark','#252235','#191725','rgba(38,35,53,.96)','#e0def4','#aaa6c5','#ea9a97'),
    make('solarized-dark','solarized dark','dark','#073642','#002b36','rgba(7,54,66,.96)','#eee8d5','#93a1a1','#2aa198'),
    make('solarized-light','solarized light','light','#fdf6e3','#eee8d5','rgba(255,251,235,.96)','#586e75','#839496','#268bd2'),
    make('sunset','sunset','dark','#29212a','#1a171d','rgba(43,31,38,.96)','#f5e9e2','#b89a8a','#f09070'),
    make('terminal','terminal','dark','#101b15','#07100b','rgba(14,28,19,.97)','#d7f2de','#8aaa92','#62d26f'),
    make('vesper','vesper','dark','#171717','#101010','rgba(28,28,28,.97)','#f1ede7','#9e9a94','#e7bba5'),
  ];

  // Name, mode, card background, readable text, and the three preview swatches.
  const palettes = [
    ['diner', 'light', '#527993', '#111e29', '#c6af57', '#e5e1d4', '#f0e9d7'],
    ['dino', 'light', '#ffffff', '#202522', '#33d36c', '#808582', '#202522'],
    ['discord', 'dark', '#303238', '#eef0f3', '#6670f0', '#8d9098', '#dce0e5'],
    ['dmg', 'light', '#d9dadb', '#3e4145', '#ae1459', '#353da3', '#414245'],
    ['dollar', 'light', '#e3e3d3', '#474f4b', '#6b8a70', '#737d67', '#515956'],
    ['dots', 'dark', '#141721', '#f8f9fd', '#ffffff', '#5e6687', '#f8f9fd'],
    ['drowning', 'dark', '#191928', '#b8b8ce', '#5178bd', '#667c9f', '#a3a2b5'],
    ['dualshot', 'light', '#797979', '#131414', '#222424', '#ededed', '#242626'],
    ['earthsong', 'dark', '#292521', '#f0cca9', '#56a165', '#ffae2c', '#edccaa'],
    ['everblush', 'dark', '#161e21', '#e4e6e4', '#8ed17d', '#88908e', '#dadfdd'],
    ['evil eye', 'light', '#0883b3', '#061722', '#e8f7fb', '#193e59', '#101e29'],
    ['ez mode', 'dark', '#096cc0', '#ffffff', '#f95dc7', '#b5d9ff', '#ffffff'],
    ['fire', 'dark', '#160909', '#fff3f1', '#dd4945', '#956c6b', '#ffffff'],
    ['fledgling', 'dark', '#3b3540', '#f1ddde', '#fb718c', '#ba949f', '#f0dddf'],
    ['metropolis', 'dark', '#11222d', '#e1edf5', '#58c3bc', '#5487a5', '#e2edf3'],
    ['mexican', 'light', '#f8ac35', '#372319', '#a0196a', '#40312c', '#fbeddb'],
    ['miami', 'light', '#ef5187', '#261421', '#18ddda', '#343539', '#ffe5ed'],
    ['miami nights', 'dark', '#19191b', '#f7f7f8', '#e05e98', '#48bcc6', '#ffffff'],
    ['midnight', 'dark', '#0f1318', '#afbfd8', '#8298be', '#63728b', '#a7b9d5'],
    ['milkshake', 'light', '#ffffff', '#222d46', '#263149', '#438da5', '#222e46'],
    ['mint', 'dark', '#0a3a54', '#e5f5db', '#66dca6', '#5b98a8', '#e5f5db'],
    ['mizu', 'light', '#afcadb', '#192e3d', '#fbfdfa', '#526b7d', '#192e3d'],
    ['modern dolch', 'dark', '#303132', '#e9ecee', '#83d8ce', '#81888c', '#e4e8eb'],
    ['modern dolch light', 'light', '#d9dbda', '#303433', '#7ecdc0', '#717574', '#333736'],
    ['modern ink', 'light', '#ffffff', '#080909', '#ff4b24', '#858987', '#080909'],
    ['monokai', 'dark', '#292a23', '#e9e9db', '#a6e22e', '#e6db74', '#f1eee4'],
    ['moonlight', 'dark', '#1c222b', '#e0ddc5', '#c5a16d', '#7a8593', '#d2cfb7'],
    ['mountain', 'dark', '#141414', '#ebebeb', '#e9e9e9', '#777777', '#e9e9e9'],
    ['mr sleeves', 'light', '#d0d6d8', '#202426', '#dba89d', '#6d7374', '#202426'],
    ['ms cupcakes', 'light', '#ffffff', '#102e3b', '#4fcee8', '#ce398f', '#102e3b'],
    ['muted', 'dark', '#505254', '#d4f5f7', '#c6b3e2', '#a3bac8', '#bfe7ec'],
    ['nautilus', 'dark', '#152435', '#65ded7', '#efb920', '#1c9298', '#25bcb2'],
    ['nebula', 'dark', '#23233a', '#c1c5d3', '#c04489', '#24bec1', '#92999a'],
    ['night runner', 'dark', '#242426', '#ececf0', '#edfa09', '#8b7db9', '#ececf0'],
    ['norse', 'dark', '#262626', '#ded2c0', '#4aa0b8', '#788182', '#dad0be'],
    ['oblivion', 'dark', '#333535', '#f4f2ed', '#bab4a7', '#959a99', '#f4f2ed'],
    ['olive', 'light', '#e7e5cd', '#34352c', '#929773', '#777867', '#34352c'],
    ['olivia', 'dark', '#211f20', '#f7efed', '#deb0a4', '#8e8082', '#f7efed'],
    ['onedark', 'dark', '#2e3440', '#b4d693', '#67b6f2', '#e9eef6', '#a2cc85'],
    ['our theme', 'dark', '#cc152a', '#ffffff', '#ffd627', '#f0c4c7', '#ffffff'],
    ['pale nimbus', 'dark', '#423d4d', '#fffde2', '#96ffd0', '#ffaba9', '#fffde2'],
    ['paper', 'light', '#efefef', '#363737', '#404242', '#858787', '#404242'],
    ['passion fruit', 'dark', '#7b2346', '#fff5fb', '#f5a8c1', '#b7a5c8', '#fff5fb'],
    ['pastel', 'light', '#deb2bf', '#503749', '#fff6b3', '#745e73', '#675367'],
    ['peach blossom', 'dark', '#292929', '#ffd1b1', '#a2c2a5', '#90907d', '#ffccab'],
    ['peaches', 'light', '#ded7c1', '#514034', '#db7e60', '#866857', '#5f493e'],
    ['phantom', 'dark', '#080b1c', '#d7dfff', '#83a9ff', '#6674a0', '#c9d5ff'],
    ['pink lemonade', 'light', '#f5d990', '#483521', '#f2a391', '#6d6055', '#fffbea'],
    ['pulse', 'dark', '#1b1d1e', '#e6f4f5', '#1cbec8', '#818c8e', '#e6f4f5'],
    ['purpleish', 'dark', '#212137', '#c9c6e6', '#a180eb', '#8076aa', '#b3add5'],
    ['rainbow trail', 'light', '#f3f3f3', '#202121', '#353737', '#545757', '#202121'],
    ['red dragon', 'dark', '#211011', '#ecd1cd', '#ff4b3f', '#e8aa2f', '#656767'],
    ['red samurai', 'dark', '#802430', '#f9eae3', '#e7b478', '#c0a39d', '#f5ddd4'],
    ['repose dark', 'dark', '#30353b', '#e4e0cd', '#d7d2bc', '#9c9b8e', '#dfdbca'],
    ['repose light', 'light', '#ede9d4', '#333638', '#686b65', '#777b72', '#34373a'],
    ['retro', 'light', '#d9d3c2', '#28261f', '#23221e', '#767265', '#25231e'],
    ['retrocast', 'dark', '#08727d', '#ffffff', '#88e0e9', '#f6dc2e', '#ffffff'],
    ['rgb', 'dark', '#151515', '#f3f3f3', '#f3f3f3', '#777777', '#eeeeee'],
    ['rose pine', 'dark', '#23212c', '#e0def4', '#9ccfd8', '#c4a7e7', '#e0def4'],
    ['rose pine dawn', 'light', '#fff8f0', '#286080', '#56949f', '#6b83b0', '#286080'],
    ['rudy', 'dark', '#192a3c', '#deded2', '#bf9d64', '#647789', '#d0d1c4'],
    ['ryujinscales', 'dark', '#0c1728', '#ffe0bd', '#ff805f', '#ffb693', '#ffe0bd'],
    ['serika', 'light', '#dfe0e1', '#35383b', '#e2b928', '#777d82', '#35383b'],
    ['serika dark', 'dark', '#303235', '#e4e2d7', '#efc52d', '#a1a19d', '#dedcd0'],
    ['sewing tin', 'dark', '#241b61', '#ffffff', '#f6cf78', '#6081df', '#ffffff'],
    ['sewing tin light', 'light', '#ffffff', '#30216f', '#33247e', '#3b5dcc', '#33247e'],
    ['shadow', 'dark', '#080808', '#eeeeee', '#eeeeee', '#636363', '#eeeeee'],
    ['shoko', 'light', '#ccd5df', '#3e5161', '#86c7dc', '#597688', '#3e5161'],
    ['slambook', 'light', '#fffde0', '#19093f', '#09071f', '#2386ac', '#230c52'],
    ['snes', 'light', '#bfc0c3', '#262729', '#554291', '#695f80', '#343439'],
    ['soaring skies', 'light', '#fdf8f1', '#202123', '#49c2ea', '#211676', '#202123'],
    ['solarized osaka', 'dark', '#061b21', '#f0ebd7', '#a0b51a', '#2aa198', '#eee8d5'],
    ['sonokai', 'dark', '#2c2e34', '#f0eff0', '#a6d67a', '#f7cc67', '#e7e7e9'],
    ['spiderman', 'dark', '#11161d', '#eef0f2', '#f34d54', '#298cff', '#f5f6fa'],
    ['stealth', 'dark', '#070809', '#b9c2c8', '#83919a', '#616e76', '#465159'],
    ['strawberry', 'light', '#f68387', '#3c1b22', '#fff3ef', '#403338', '#fff9f6'],
    ['striker', 'dark', '#164778', '#e5eff7', '#d5dfea', '#a4bbcc', '#d5dfea'],
    ['suisei', 'dark', '#3a485e', '#e9edf8', '#beeafb', '#fc9d50', '#dce4f2'],
    ['superuser', 'dark', '#272c33', '#e9f8f5', '#48f5b2', '#78929c', '#e4f5f0'],
    ['sweden', 'dark', '#075aa1', '#ffffff', '#ffd526', '#7fc0df', '#f5fbff'],
    ['tangerine', 'light', '#ffeddf', '#462719', '#ff620f', '#af6241', '#472716'],
    ['taro', 'light', '#b2b5f5', '#201c40', '#221c3d', '#656188', '#211b3b'],
    ['terra', 'dark', '#101613', '#f4f0d5', '#94c85c', '#657c4d', '#f1edce'],
    ['terrazzo', 'light', '#f0e4d8', '#104142', '#e27f58', '#548384', '#104142'],
    ['terror below', 'dark', '#102320', '#e2f1ed', '#6dbaaa', '#4c978e', '#e2f1ed'],
    ['tiramisu', 'light', '#d0c7bb', '#563529', '#c59873', '#956957', '#825b4c'],
    ['trackday', 'dark', '#414961', '#ecedf3', '#f7785e', '#adb9ce', '#dfe0e5'],
    ['trance', 'dark', '#080d25', '#ffffff', '#eb378a', '#67779c', '#ffffff'],
    ['tron orange', 'dark', '#101f20', '#f9fdfc', '#f4f01b', '#ff8b11', '#ffffff'],
    ['vaporwave', 'light', '#a7a6e9', '#282344', '#d860c8', '#514c6a', '#f1e9f6'],
    ['vesper light', 'light', '#fdfdfd', '#111111', '#ff7900', '#888888', '#111111'],
    ['viridescent', 'dark', '#2e3534', '#eaf4dd', '#9ad7b9', '#80ad95', '#eaf4dd'],
    ['voc', 'dark', '#1e1020', '#f7ecee', '#e2c9a9', '#a3839b', '#f7ecee'],
    ['vscode', 'dark', '#1f1f1f', '#dedede', '#2e9ce6', '#818181', '#dedede'],
    ['watermelon', 'dark', '#204437', '#e0d5c9', '#f2848d', '#94aa9a', '#e0d5c9'],
    ['wavez', 'dark', '#1c2a2f', '#e9f2eb', '#77d655', '#68979d', '#e9f2eb'],
    ['witch girl', 'light', '#f1d9d9', '#345e54', '#578475', '#507d70', '#476f63'],
  ];

  const newThemes = palettes.map(([name, mode, background, foreground, ...swatches]) => {
    const [accent, secondary, alternate] = swatches;
    const well = `color-mix(in srgb, ${background} 94%, black)`;
    const panel = `color-mix(in srgb, ${background} 93%, ${foreground})`;
    const muted = `color-mix(in srgb, ${foreground} 78%, ${background})`;
    const sellColor = secondary === accent ? alternate : secondary;
    const theme = make(name.replaceAll(' ', '-'), name, mode, background, well, panel, foreground, muted, accent, sellColor);
    theme.colors['accent-ink'] = theme.colors['trade-buy-ink'];
    theme.swatches = swatches;
    return theme;
  });

  const [dark, light, ...existing] = originalThemes;
  return [dark, light, ...[...existing, ...newThemes].sort((a, b) => a.name.localeCompare(b.name, 'en'))];
})();


/* Terminal Outline — local, resolution-independent UI icons. */
(function (root) {
  'use strict';
  const paths = {
    cursor: '<path d="m6 3 13 9-6 1-3 7z"/>',
    crosshair: '<path d="M12 1v7m0 8v7M1 12h7m8 0h7M12 11v2m-1-1h2"/>',
    trend: '<path d="m5 19 14-14"/><circle cx="4" cy="20" r="1.7"/><circle cx="20" cy="4" r="1.7"/>',
    ray: '<path d="m6.4 17.6 4.2-4.2m2.8-2.8L20 4"/><circle cx="5" cy="19" r="1.7"/><circle cx="12" cy="12" r="1.7"/>',
    hray: '<circle cx="5" cy="12" r="1.7"/><path d="M6.7 12H21"/>',
    curve: '<path d="M5.4 17.8Q7.2 12.6 9.5 10.6M12.6 8.3Q15.2 6.6 18 5.9"/><circle cx="4.5" cy="19.5" r="2"/><circle cx="11" cy="9.4" r="2"/><circle cx="19.8" cy="5.5" r="2"/>',
    fib: '<path d="M2 4h20M2 9h16M6 14h16M2 19h20"/><circle cx="20" cy="9" r="1.6"/><circle cx="4" cy="14" r="1.6"/>',
    patterns: '<path d="m4 19 3-14 5 10 6-11 2 15-13-8 13 8"/><circle cx="4" cy="19" r="1.5"/><circle cx="7" cy="5" r="1.5"/><circle cx="12" cy="15" r="1.5"/><circle cx="18" cy="4" r="1.5"/><circle cx="20" cy="19" r="1.5"/>',
    forecast: '<path d="M6.5 5h14.5M3 13h18M6.5 21h14.5"/><circle cx="4.5" cy="5" r="1.7"/><circle cx="4.5" cy="21" r="1.7"/><path d="M10.5 7v4h3"/>',
    forecast_short: '<path d="M6.5 3h14.5M3 11h18M6.5 19h14.5"/><circle cx="4.5" cy="3" r="1.7"/><circle cx="4.5" cy="19" r="1.7"/><path d="M13.5 13.5c0-.6-.6-1-1.5-1s-1.5.4-1.5 1c0 .7.8.9 1.5 1.1.8.2 1.5.4 1.5 1.1 0 .6-.6 1-1.5 1s-1.5-.4-1.5-1"/>',
    shapes: '<rect x="3" y="3" width="10" height="10" rx="2"/><circle cx="16.5" cy="16.5" r="4.5"/>',
    text: '<path d="M6 5V3h12v2M12 3v18M8 21h8"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14a4.5 4.5 0 0 0 8 0M8 9h.01M16 9h.01"/>',
    magnet: '<path d="M4 20V9a8 8 0 0 1 16 0v11h-5V9a3 3 0 0 0-6 0v11zM4 15h5m6 0h5"/>',
    pencil: '<path d="m15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z"/>',
    brush: '<path d="m9 16 11-13 3 3-13 11M9 16c-1-2-5-1-5 2 0 2-1 3-3 4 4 1 9-1 8-6Z"/>',
    lock: '<rect x="5" y="10" width="14" height="12" rx="1"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 15v3"/>',
    unlock: '<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 7.5-2M12 14v3"/>',
    eye: '<path d="M1 12c3-5 7-7 11-7s8 2 11 7c-3 5-7 7-11 7S4 17 1 12Z"/><circle cx="12" cy="12" r="3"/>',
    trash: '<path d="M3 5h18M9 5V2h6v3M6 8l1 14h10l1-14M10 9v10m4-10v10"/>',
    copy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    up: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
    down: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
    settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="var(--icon-surface, #131722)"/><circle cx="15" cy="17" r="3" fill="var(--icon-surface, #131722)"/>',
    refresh: '<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',
    indicator: '<path d="M4 18 9 6l6 12 5-8M3 21h18"/>',
    bell: '<path d="M5 16h14l-2-3V9a5 5 0 0 0-10 0v4zM10 20h4M12 2v2"/>',
    replay: '<path d="M5 5v14m14-14L8 12l11 7z"/>',
    play: '<path d="m7 4 13 8-13 8z"/>',
    pause: '<path d="M8 4v16M16 4v16"/>',
    next: '<path d="m5 4 11 8-11 8zM20 4v16"/>',
    wallet: '<path d="M20 7V5a2 2 0 0 0-2-2H5a3 3 0 0 0 0 6h15v12H5a3 3 0 0 1-3-3V6"/><path d="M20 12h-6v5h6M16 14.5h.01"/>',
    link: '<path d="m10 14 4-4M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m0 12a4 4 0 0 0 6 0l5-5a4 4 0 0 0-6-6l-1 1" transform="translate(1 0) scale(.92)"/>',
    layout: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M11 3v18m0-9h10"/>',
    fullscreen: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
    ruler: '<path d="m2 17 15-15 5 5L7 22zM14 5l3 3m-6 0 2 2m-5 1 3 3m-6 0 2 2"/>',
    rectangle: '<path d="M5 3h14M21 5v14M19 21H5M3 19V5"/><circle cx="3" cy="3" r="1.7"/><circle cx="21" cy="3" r="1.7"/><circle cx="3" cy="21" r="1.7"/><circle cx="21" cy="21" r="1.7"/>',
    circle: '<circle cx="12" cy="12" r="9"/>',
    ellipse: '<ellipse cx="12" cy="12" rx="10" ry="6" transform="rotate(-30 12 12)"/>',
    triangle: '<path d="m12 3 10 18H2z"/>',
    arrow: '<path d="M4 20 20 4M9 4h11v11"/>',
    channel: '<path d="m3 14 16-11M5 21 21 10M4 18 20 7"/>',
    pitchfork: '<path d="M12 21V9m-7 6V4m14 11V4M5 9l7 6 7-6"/>',
    wave: '<path d="M2 12c3-13 7-13 10 0s7 13 10 0"/>',
    arc: '<path d="M3 20a17 17 0 0 1 18-17M3 20h18"/>',
    spiral: '<path d="M12 12c-4-4 5-7 6-1 2 10-13 13-15 2C1 1 20-2 22 11"/>',
    fan: '<path d="M3 21 21 3M3 21h18M3 21l18-9M3 21 12 3"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18m6-18v18M3 9h18M3 15h18"/>',
    candles: '<path d="M7.5 3.5v3m0 11v3"/><rect x="5.25" y="6.5" width="4.5" height="11" rx="0.9"/><path d="M16.25 6.25v2.75m0 6.5v2.75"/><rect x="14" y="9" width="4.5" height="6.5" rx="0.9"/>',
    line_chart: '<path d="m4 17.5 5.5-5.5 4 3.5 6.5-7"/>',
    bars: '<path d="M5 6v14m7-17v14m7-10v14M3 9h4m3-2h4m3 4h4"/>',
    volume: '<path d="M3 21h18M5 21v-5h4v5m2 0V9h4v12m2 0V3h4v18"/>',
    volume_profile: '<path d="M4 3v18M4 5h8v3H4M4 9.5h15v3H4M4 14h11v3H4M4 18.5h6v2.5H4M18.5 3v18" stroke-linecap="round"/>',
    note: '<path d="M4 3h16v12l-6 6H4zM14 21v-6h6M8 7h8M8 11h5"/>',
    comment: '<path d="M21 14a3 3 0 0 1-3 3H9l-6 4V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3zM7 8h10M7 12h6"/>',
    pin: '<path d="M18 9c0 5-6 12-6 12S6 14 6 9a6 6 0 0 1 12 0Z"/><circle cx="12" cy="9" r="2"/>',
    flag: '<path d="M5 21V3m0 1c5-4 9 4 15 0v11c-6 4-10-4-15 0"/>',
    star: '<path d="m12 2.8 2.8 5.7 6.3.9-4.5 4.4 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.5-4.4 6.3-.9z"/>',
    image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 4-5 4 5"/>',
    horizontal: '<path d="M1 12h4m4 0h14"/><circle cx="7" cy="12" r="1.7"/>',
    vertical: '<path d="M12 2v20"/><circle cx="12" cy="7" r="2"/>',
    time: '<path d="M5 3v18M12 3v18M19 3v18M3 18l18-12"/>',
    angle: '<path d="M3 20h18M3 20 17 4M12 20a9 9 0 0 0-3-7"/>',
    range: '<path d="M5 3h14M5 21h14M12 6v12m-3-9 3-3 3 3m-6 6 3 3 3-3"/>',
  };
  function svg(name) {
    return `<svg class="tt-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name] || paths.trend}</svg>`;
  }
  function tool(kind) {
    if (paths[kind]) return svg(kind);
    const rules = [
      [/horizontal/, 'horizontal'], [/vertical/, 'vertical'], [/cross-line/, 'crosshair'],
      [/pitchfork/, 'pitchfork'], [/channel|regression|flat-top|disjoint/, 'channel'],
      [/angle/, 'angle'], [/spiral/, 'spiral'], [/circles/, 'circle'], [/arcs|sector/, 'arc'],
      [/fan|wedge/, 'fan'], [/gann/, 'grid'], [/fib.*time|time-zone|cyclic/, 'time'], [/fib/, 'fib'],
      [/elliott|pattern|drives/, 'patterns'], [/sine|cycles|curve/, 'wave'],
      [/volume/, 'volume'], [/vwap|ghost/, 'indicator'], [/position|forecast/, 'forecast'],
      [/range/, 'range'], [/brush|highlighter/, 'pencil'], [/arrow.*down/, 'down'], [/arrow.*up/, 'up'], [/arrow/, 'arrow'],
      [/rectangle/, 'rectangle'], [/path|polyline/, 'patterns'], [/note|label|signpost/, 'note'],
      [/callout/, 'comment'], [/table/, 'grid'], [/flag/, 'flag'], [/line|ray/, 'trend'],
    ];
    return svg((rules.find(([pattern]) => pattern.test(kind)) || [null, 'trend'])[1]);
  }
  root.TerminalIcons = { svg, tool };
  if (typeof module !== 'undefined') module.exports = root.TerminalIcons;
})(typeof window !== 'undefined' ? window : globalThis);


/* Keep closing surfaces painted until the reverse of their opening transition finishes. */
(()=>{
 const pending=new WeakMap(),modalStates=new WeakMap(),closing=new Map(),duration=280;
 const reduced=()=>(document.querySelector('qt-body')||document.body)?.classList.contains('reduce-motion');
 function cancel(el){const timer=pending.get(el);if(timer)clearTimeout(timer);pending.delete(el);closing.delete(el);if(el.classList.contains('surface-closing'))el.classList.remove('surface-closing');}
 function exit(el,hide,wasVisible=false){
  if(pending.has(el))return;
  if(reduced()||(!wasVisible&&getComputedStyle(el).display==='none')){cancel(el);if(hide)el.hidden=true;return;}
  el.inert=true;el.classList.add('surface-closing');
  closing.set(el,hide);
  const style=getComputedStyle(el),milliseconds=value=>parseFloat(value)*(value.trim().endsWith('ms')?1:1000)||0;
  const times=(style.transitionDuration||'').split(',').map(milliseconds),delays=(style.transitionDelay||'0s').split(',').map(milliseconds);
  const finish=Math.max(0,...times.map((time,i)=>time+delays[i%delays.length]))||(el.id==='desktop-panel'?200:el.classList.contains('modal')?240:duration);
  pending.set(el,setTimeout(()=>{pending.delete(el);closing.delete(el);if(hide)el.hidden=true;el.classList.remove('surface-closing');},finish));
 }
 function setOpen(el,show,stateClass=null){
  if(show){cancel(el);el.hidden=false;if(stateClass)el.classList.add(stateClass);el.inert=false;return;}
  // Keep display alive before the logical open class is removed.
  if(!reduced()&&getComputedStyle(el).display!=='none')el.classList.add('surface-closing');
  if(stateClass)el.classList.remove(stateClass);el.inert=true;
  exit(el,true);
 }
 function remove(el){
  if(!el)return;
  if(reduced()||!el.animate){el.remove();return;}
  el.inert=true;
  el.animate([{translate:'0 0',clipPath:'inset(0 round 12px)'},{translate:'0 4px',clipPath:'inset(50% 0 round 12px)'}],{duration:140,easing:'ease-out'}).finished.then(()=>el.remove(),()=>el.remove());
 }
 window.TerminalSurfaceMotion={setOpen,remove};
 document.addEventListener?.('terminal-motion-change',event=>{
  if(!event.detail.reduced)return;
  for(const [el,hide] of closing){cancel(el);if(hide)el.hidden=true;}
 });
 function observeModal(el){
  const open=el.classList.contains('show'),before=modalStates.get(el);modalStates.set(el,open);
  if(open){cancel(el);el.inert=false;return;}
  if(before===true)exit(el,false,true);
 }
 function start(){
  document.querySelectorAll('.modal').forEach(el=>modalStates.set(el,el.classList.contains('show')));
  new MutationObserver(records=>{
   const changed=new Set();
   for(const record of records){
    if(record.type==='attributes'&&record.target.classList?.contains('modal'))changed.add(record.target);
    if(record.type==='childList')for(const node of record.addedNodes)if(node.nodeType===1){if(node.matches('.modal'))changed.add(node);node.querySelectorAll('.modal').forEach(el=>changed.add(el));}
   }
   changed.forEach(observeModal);
  }).observe(document.querySelector('qt-body')||document.body,{subtree:true,attributes:true,attributeFilter:['class'],childList:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();


/* Settings sheets share one active owner, including pending async opens. */
const TerminalSettingsPanels = {
  active: null,
  isPopoverOpen(el) {
    if (!el) return false;
    try { return Boolean(el.matches?.(':popover-open')); }
    catch { return Boolean(el.classList?.contains?.('open')); }
  },
  hidePopoverSafe(el) {
    if (!el) return;
    try { if (this.isPopoverOpen(el)) el.hidePopover?.(); } catch {}
    el.classList?.remove?.('open');
  },
  dismissMenus() {
    if(typeof document==='undefined')return;
    if(typeof Event==='function')document.dispatchEvent?.(new Event('terminal-settings-dismiss'));
    // Also clear any orphaned menu whose original owner was parked or replaced.
    for(const menu of document.querySelectorAll?.('.settings-select-menu')||[]){
      this.hidePopoverSafe(menu);
    }
    this.hidePopoverSafe(document.getElementById?.('timeframe-menu'));
    this.hidePopoverSafe(document.getElementById?.('chart-type-menu'));
    document.getElementById?.('layout-popover')?.classList.remove('show');
    if(typeof TemplateMenu!=='undefined')TemplateMenu.closePopup(false);
  },
  closeActive() {
    const current=this.active;this.active=null;
    if(current)current.close();
    this.dismissMenus();
  },
  open(owner, close) {
    document.dispatchEvent(new Event("terminal-settings-open"));
    this.dismissMenus();
    if (this.active && this.active.owner !== owner) this.active.close();
    this.active = { owner, close };
  }
};
/* Chart appearance only. Exchange sessions and indicator calculation clocks stay separate. */

/* Small anchored confirmation, without blocking the browser or resetting early. */
(()=>{
 let popup,opener,commit;
 const isPopOpen=el=>{try{return Boolean(el?.matches?.(':popover-open'));}catch{return Boolean(el?.classList?.contains?.('open'));}};
 const showPop=el=>{try{if(el?.showPopover)el.showPopover();else el?.classList?.add?.('open');}catch{el?.classList?.add?.('open');}};
 const hidePop=el=>{try{if(isPopOpen(el))el.hidePopover?.();}catch{}el?.classList?.remove?.('open');};
 function close(){if(!popup)return;hidePop(popup);opener?.setAttribute('aria-expanded','false');opener?.focus?.({preventScroll:true});}
 function open({anchor,title,message,confirmLabel='Confirm',onConfirm}){
  if(!popup){popup=document.createElement('section');popup.className='settings-confirm';popup.setAttribute('popover','manual');popup.setAttribute('role','alertdialog');popup.setAttribute('aria-labelledby','settings-confirm-title');popup.setAttribute('aria-describedby','settings-confirm-message');popup.innerHTML='<h3 id="settings-confirm-title"></h3><p id="settings-confirm-message"></p><div><button type="button" class="confirm-cancel">Cancel</button><button type="button" class="confirm-apply"></button></div>';document.body.append(popup);popup.querySelector('.confirm-cancel').onclick=close;popup.querySelector('.confirm-apply').onclick=()=>{const action=commit;close();action?.();};popup.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}if(e.key==='Tab'){const buttons=[...popup.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();}});document.addEventListener('pointerdown',e=>{if(isPopOpen(popup)&&!popup.contains(e.target)&&!opener?.contains(e.target))close();});document.addEventListener('terminal-settings-dismiss',close);}
  hidePop(popup);opener=anchor;commit=onConfirm;popup.querySelector('h3').textContent=title;popup.querySelector('p').textContent=message;popup.querySelector('.confirm-apply').textContent=confirmLabel;anchor.setAttribute('aria-haspopup','dialog');anchor.setAttribute('aria-expanded','true');showPop(popup);const r=anchor.getBoundingClientRect(),w=popup.offsetWidth,h=popup.offsetHeight;popup.style.left=Math.max(10,Math.min(innerWidth-w-10,r.left))+'px';popup.style.top=Math.max(10,Math.min(innerHeight-h-10,r.top-h-10))+'px';popup.querySelector('.confirm-cancel').focus();
 }
 window.TerminalConfirm={open,close};
})();


/* Deep Profile (Fixed Range Volume Profile) — pure calculation engine (Browser + Node). */
const VolumeProfile = (() => {
  const MAX_CACHE = 64;
  const cache = new Map();

  function lowerBound(bars, t) {
    let lo = 0, hi = bars.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (bars[mid].time < t) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function selectSourceBars(chart, t1, t2) {
    const chartBars = Array.isArray(chart?.bars) ? chart.bars : [];
    if (!chartBars.length) return { bars: [], src: [], rangeEnd: 0, cutoff: 0 };
    const tfSec = Math.max(1, Number(chart.tfSeconds) || 60);
    const lastBar = chartBars[chartBars.length - 1];
    const maxEnd = lastBar.time + tfSec - 1;
    const cutoff = (chart.replayMode && Number.isFinite(chart.replayClock))
      ? Math.min(chart.replayClock - 1, maxEnd)
      : maxEnd;

    const rangeStart = Math.min(t1, t2);
    const rangeEnd = Math.min(Math.max(t1, t2), cutoff);
    if (rangeEnd < rangeStart) return { bars: [], src: [], rangeEnd, cutoff };

    const useRaw = tfSec >= 60 && Array.isArray(chart.rawBars) && chart.rawBars.length > 0;
    let src = useRaw ? chart.rawBars : chartBars;
    if (useRaw && rangeStart < chart.rawBars[0].time && chartBars[0].time + tfSec <= chart.rawBars[0].time) {
      const rawFirst = chart.rawBars[0].time;
      const prefix = [];
      for (let k = 0; k < chartBars.length; k++) {
        // Only include HTF bars whose entire interval ends at or before the first raw 1m bar (no double-counting).
        if (chartBars[k].time + tfSec <= rawFirst) prefix.push(chartBars[k]);
        else break;
      }
      if (prefix.length) src = prefix.concat(chart.rawBars);
    }
    const isRth = (chart.appearance?.sessionMode || chart.sessionMode) === 'RTH';
    const meta = chart.metadata;
    const filterRth = useRaw && isRth && meta && typeof MarketData !== 'undefined' && typeof MarketData.inRegularSession === 'function';

    const out = [];
    let i = lowerBound(src, rangeStart);
    for (; i < src.length; i++) {
      const b = src[i];
      if (b.time > rangeEnd) break;
      if (filterRth && !MarketData.inRegularSession(b, meta)) continue;
      out.push(b);
    }
    return { bars: out, src, rangeEnd, cutoff, filterRth, meta };
  }

  function findNakedTouch(src, rangeEnd, cutoff, price, filterRth, meta) {
    if (!Array.isArray(src) || !src.length || !Number.isFinite(price)) return null;
    let i = lowerBound(src, rangeEnd + 1);
    for (; i < src.length; i++) {
      const b = src[i];
      if (b.time > cutoff) break;
      if (filterRth && !MarketData.inRegularSession(b, meta)) continue;
      if (Number.isFinite(b.low) && Number.isFinite(b.high) && b.low <= price && b.high >= price) {
        return b.time;
      }
    }
    return null;
  }

  function computeProfile(bars, opts = {}) {
    if (!Array.isArray(bars) || !bars.length) return null;

    let minPrice = Infinity, maxPrice = -Infinity;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      if (Number.isFinite(b.low) && b.low < minPrice) minPrice = b.low;
      if (Number.isFinite(b.high) && b.high > maxPrice) maxPrice = b.high;
    }
    if (!Number.isFinite(minPrice) || !Number.isFinite(maxPrice) || maxPrice < minPrice) return null;

    const layout = opts.vpRowLayout === 'ticks' ? 'ticks' : (opts.vpRowLayout === 'auto' ? 'auto' : 'rows');
    const tickSize = Math.max(1e-6, Number(opts.tickSize) || 0.25);
    const priceSpan = maxPrice - minPrice;
    let numRows;
    let step;
    if (layout === 'auto') {
      const factor = Math.max(1, Math.min(10, Number(opts.vpAutoFactor) || 2));
      const targetRows = Math.max(16, Math.min(120, Math.round(64 / Math.sqrt(factor))));
      const rawTicks = Math.max(1, Math.ceil((priceSpan / tickSize) / targetRows));
      step = rawTicks * tickSize;
      numRows = Math.max(1, Math.min(300, Math.ceil(priceSpan / step) || 1));
      if (priceSpan > numRows * step) step = priceSpan / numRows;
    } else if (layout === 'ticks') {
      const ticksPerRow = Math.max(1, Math.round(Number(opts.vpRowSize) || 4));
      step = ticksPerRow * tickSize;
      numRows = Math.max(1, Math.min(300, Math.ceil(priceSpan / step) || 1));
      if (priceSpan > numRows * step) step = priceSpan / numRows;
    } else {
      numRows = Math.max(10, Math.min(200, Math.round(Number(opts.vpRowSize) || 24)));
      step = priceSpan / numRows;
    }

    if (step <= 1e-9) {
      step = tickSize;
      numRows = 1;
    }

    const rows = new Array(numRows);
    for (let r = 0; r < numRows; r++) {
      const lo = minPrice + r * step;
      const hi = r === numRows - 1 ? Math.max(lo + step, maxPrice) : lo + step;
      rows[r] = { low: lo, high: hi, mid: (lo + hi) * 0.5, upVol: 0, downVol: 0, totalVol: 0, delta: 0, deltaPct: 0, inVa: false, isHvn: false, isLvn: false };
    }

    const wantDevPoc = !!opts.vpShowDevPoc;
    const wantVwap = !!opts.vpShowVwap;
    const devPoc = wantDevPoc ? [] : null;
    const vwap = wantVwap ? [] : null;
    let runPocIdx = 0, runMaxVol = -1;
    let cumPV = 0, cumV = 0;
    let totalVolume = 0, totalAskVol = 0, totalBidVol = 0;

    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const vol = Number(b.volume);
      if (!Number.isFinite(vol) || vol <= 0) continue;

      // ponytail: OHLCV bars lack L1 aggressor ticks; use real askVol/bidVol when feed provides them, else candle polarity.
      let askShare, bidShare;
      if (Number.isFinite(b.askVol) && Number.isFinite(b.bidVol) && (b.askVol + b.bidVol) > 0) {
        const s = b.askVol + b.bidVol;
        askShare = b.askVol / s;
        bidShare = b.bidVol / s;
      } else {
        const isUp = (b.close ?? b.open) >= (b.open ?? b.close);
        askShare = isUp ? 1 : 0;
        bidShare = isUp ? 0 : 1;
      }

      const bLo = Math.max(minPrice, b.low);
      const bHi = Math.min(maxPrice, b.high);
      const span = bHi - bLo;

      if (span <= 1e-9) {
        const idx = Math.max(0, Math.min(numRows - 1, Math.floor((b.close - minPrice) / step)));
        rows[idx].upVol += vol * askShare;
        rows[idx].downVol += vol * bidShare;
        rows[idx].totalVol += vol;
        if (wantDevPoc && rows[idx].totalVol > runMaxVol) {
          runMaxVol = rows[idx].totalVol;
          runPocIdx = idx;
        }
      } else {
        const startIdx = Math.max(0, Math.min(numRows - 1, Math.floor((bLo - minPrice) / step)));
        const endIdx = Math.max(startIdx, Math.min(numRows - 1, Math.floor((bHi - minPrice - 1e-12) / step)));
        for (let r = startIdx; r <= endIdx; r++) {
          const overlap = Math.max(0, Math.min(bHi, rows[r].high) - Math.max(bLo, rows[r].low));
          if (overlap <= 0) continue;
          const share = vol * (overlap / span);
          rows[r].upVol += share * askShare;
          rows[r].downVol += share * bidShare;
          rows[r].totalVol += share;
          if (wantDevPoc && rows[r].totalVol > runMaxVol) {
            runMaxVol = rows[r].totalVol;
            runPocIdx = r;
          }
        }
      }

      totalVolume += vol;
      totalAskVol += vol * askShare;
      totalBidVol += vol * bidShare;

      if (wantDevPoc) {
        const p = rows[runPocIdx].mid;
        if (!devPoc.length || devPoc[devPoc.length - 1].price !== p || i === bars.length - 1) {
          devPoc.push({ time: b.time, price: p });
        }
      }
      if (wantVwap) {
        const tp = ((b.high ?? b.close) + (b.low ?? b.close) + (b.close ?? b.open)) / 3;
        cumPV += tp * vol;
        cumV += vol;
        vwap.push({ time: b.time, price: cumPV / cumV });
      }
    }

    if (totalVolume <= 0) return null;

    const minFilter = Math.max(0, Number(opts.vpMinVolFilter) || 0);
    let pocIdx = 0, deltaPocIdx = 0;
    let maxRowVol = -1, maxAbsDelta = 0, maxBidAsk = 0;
    for (let r = 0; r < numRows; r++) {
      const row = rows[r];
      if (minFilter > 0 && row.totalVol < minFilter) {
        row.upVol = 0; row.downVol = 0; row.totalVol = 0;
      }
      row.delta = row.upVol - row.downVol;
      row.deltaPct = row.totalVol > 0 ? (row.delta / row.totalVol) * 100 : 0;
      if (row.totalVol > maxRowVol) { maxRowVol = row.totalVol; pocIdx = r; }
      const ad = Math.abs(row.delta);
      if (ad > maxAbsDelta) { maxAbsDelta = ad; deltaPocIdx = r; }
      if (row.upVol > maxBidAsk) maxBidAsk = row.upVol;
      if (row.downVol > maxBidAsk) maxBidAsk = row.downVol;
    }
    if (maxRowVol <= 0) return null;

    // TradingView / DeepCharts 2-row lookahead Value Area expansion
    const vaPct = Math.max(10, Math.min(99, Number(opts.vpValueAreaPct) || 70)) / 100;
    const targetVol = totalVolume * vaPct;
    let vaLo = pocIdx, vaHi = pocIdx;
    let vaVol = rows[pocIdx].totalVol;
    rows[pocIdx].inVa = true;

    while (vaVol < targetVol && (vaLo > 0 || vaHi < numRows - 1)) {
      const up1 = vaHi + 1 < numRows ? rows[vaHi + 1].totalVol : 0;
      const up2 = vaHi + 2 < numRows ? rows[vaHi + 2].totalVol : 0;
      const dn1 = vaLo - 1 >= 0 ? rows[vaLo - 1].totalVol : 0;
      const dn2 = vaLo - 2 >= 0 ? rows[vaLo - 2].totalVol : 0;

      if (vaHi < numRows - 1 && (up1 + up2 >= dn1 + dn2 || vaLo === 0)) {
        vaHi += 1;
        rows[vaHi].inVa = true;
        vaVol += rows[vaHi].totalVol;
        if (vaVol < targetVol && vaHi + 1 < numRows) {
          vaHi += 1;
          rows[vaHi].inVa = true;
          vaVol += rows[vaHi].totalVol;
        }
      } else if (vaLo > 0) {
        vaLo -= 1;
        rows[vaLo].inVa = true;
        vaVol += rows[vaLo].totalVol;
        if (vaVol < targetVol && vaLo - 1 >= 0) {
          vaLo -= 1;
          rows[vaLo].inVa = true;
          vaVol += rows[vaLo].totalVol;
        }
      } else {
        break;
      }
    }

    // Peaks (HVN) & Valleys (LVN) detection via 3-bin neighborhood
    const hvnIndices = [];
    const lvnIndices = [];
    if (numRows >= 5) {
      for (let r = 1; r < numRows - 1; r++) {
        const v = rows[r].totalVol;
        const prev = rows[r - 1].totalVol;
        const next = rows[r + 1].totalVol;
        if (v >= prev && v >= next && v >= maxRowVol * 0.55 && (v > prev || v > next)) {
          rows[r].isHvn = true;
          hvnIndices.push(r);
        } else if (v <= prev && v <= next && v > 0 && v <= maxRowVol * 0.25 && (v < prev || v < next)) {
          rows[r].isLvn = true;
          lvnIndices.push(r);
        }
      }
    }

    return {
      rows,
      minPrice,
      maxPrice,
      pocIdx,
      pocPrice: rows[pocIdx].mid,
      deltaPocIdx,
      deltaPocPrice: rows[deltaPocIdx].mid,
      vahPrice: rows[vaHi].high,
      valPrice: rows[vaLo].low,
      totalVolume,
      totalAskVol,
      totalBidVol,
      totalDelta: totalAskVol - totalBidVol,
      maxRowVol,
      maxAbsDelta,
      maxBidAsk,
      hvnIndices,
      lvnIndices,
      devPoc,
      vwap,
      nakedPocEndTime: null
    };
  }

  function compute(chart, drawing) {
    if (!chart || !drawing?.p1 || !drawing?.p2) return null;
    const t1 = drawing.p1.time, t2 = drawing.p2.time;
    if (!Number.isFinite(t1) || !Number.isFinite(t2)) return null;

    const { bars, src, rangeEnd, cutoff, filterRth, meta } = selectSourceBars(chart, t1, t2);
    if (!bars.length) return null;

    const lastB = bars[bars.length - 1];
    const layout = drawing.vpRowLayout || 'auto';
    const rowSize = Number(drawing.vpRowSize) || 24;
    const autoFactor = Number(drawing.vpAutoFactor) || 2;
    const vaPct = Number(drawing.vpValueAreaPct) || 70;
    const minFilter = Number(drawing.vpMinVolFilter) || 0;
    const showDevPoc = !!drawing.vpShowDevPoc;
    const showVwap = !!drawing.vpShowVwap;
    const nakedPoc = !!drawing.vpNakedPoc;
    const tickSize = Number(chart.metadata?.tickSize) || 0.25;
    const isRth = (chart.appearance?.sessionMode || chart.sessionMode) === 'RTH' ? 1 : 0;
    const srcTail = src.length ? `${src.length}:${src[src.length - 1].time}:${src[src.length - 1].close}` : '0';
    const key = `${chart.symbol || ''}|${chart.timeframe || chart.tfSeconds || 60}|${isRth}|${cutoff}|${Math.min(t1, t2)}|${Math.max(t1, t2)}|${layout}|${rowSize}|${autoFactor}|${vaPct}|${minFilter}|${showDevPoc?1:0}|${showVwap?1:0}|${nakedPoc?1:0}|${tickSize}|${bars.length}|${lastB.time}|${lastB.volume || 0}|${nakedPoc ? srcTail : ''}`;

    if (cache.has(key)) {
      const hit = cache.get(key);
      cache.delete(key);
      cache.set(key, hit);
      return hit;
    }

    const res = computeProfile(bars, {
      vpRowLayout: layout,
      vpRowSize: rowSize,
      vpAutoFactor: autoFactor,
      vpValueAreaPct: vaPct,
      vpMinVolFilter: minFilter,
      vpShowDevPoc: showDevPoc,
      vpShowVwap: showVwap,
      tickSize
    });
    if (res && nakedPoc) {
      res.nakedPocEndTime = findNakedTouch(src, rangeEnd, cutoff, res.pocPrice, filterRth, meta);
    }
    if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value);
    cache.set(key, res);
    return res;
  }

  function clearCache() { cache.clear(); }

  return { selectSourceBars, computeProfile, compute, clearCache };
})();

if (typeof window !== 'undefined') window.VolumeProfile = VolumeProfile;
if (typeof module !== 'undefined') module.exports = VolumeProfile;


/* Drawing properties are plain data so saved workspaces and templates share one format. */
const DrawingModel = (() => {
  const DEFAULT_FONT = "'Inter', -apple-system, BlinkMacSystemFont, sans-serif";
  const DEFAULT_FIB_LEVELS = [
    { coeff: 0, color: '#787b86', visible: true },
    { coeff: 0.236, color: '#f23645', visible: true },
    { coeff: 0.382, color: '#ff9800', visible: true },
    { coeff: 0.5, color: '#4caf50', visible: true },
    { coeff: 0.618, color: '#089981', visible: true },
    { coeff: 0.786, color: '#00bcd4', visible: true },
    { coeff: 1, color: '#787b86', visible: true },
    { coeff: 1.618, color: '#2962ff', visible: true },
    { coeff: 2.618, color: '#f23645', visible: true },
    { coeff: 3.618, color: '#9c27b0', visible: true },
    { coeff: 4.236, color: '#e91e63', visible: true },
    { coeff: 1.272, color: '#ff9800', visible: false },
    { coeff: 1.414, color: '#f23645', visible: false },
    { coeff: 2, color: '#00bcd4', visible: false },
    { coeff: 2.272, color: '#ff9800', visible: false },
    { coeff: 2.414, color: '#4caf50', visible: false },
    { coeff: 3, color: '#00bcd4', visible: false },
    { coeff: 3.272, color: '#787b86', visible: false },
    { coeff: 3.414, color: '#2962ff', visible: false },
    { coeff: 4, color: '#f23645', visible: false },
    { coeff: 4.272, color: '#9c27b0', visible: false },
    { coeff: 4.414, color: '#e91e63', visible: false },
    { coeff: 4.618, color: '#ff9800', visible: false },
    { coeff: 4.764, color: '#089981', visible: false }
  ];
  const cloneFibLevels = () => DEFAULT_FIB_LEVELS.map(l => ({ ...l }));
  const names = { box:'Rectangle', line:'Trend Line', ray:'Ray', hline:'Horizontal Line', hray:'Horizontal Ray', vline:'Vertical Line', curve:'Curve', fib:'Fib Retracement', text:'Text', position:'Long / Short Position', measure:'Measure', brush:'Brush', volume_profile:'Volume Profile' };
  const groups = { ticks:1, seconds:59, minutes:59, hours:24, days:366, weeks:52, months:12, ranges:1 };
  const defaultVis = Object.fromEntries(Object.entries(groups).map(([k,max]) => [k,{ enabled:true,min:1,max }]));
  const LAST_STYLES_KEY = 'terminal_drawing_last_styles_v1';
  const STYLE_STRIP_KEYS = new Set(['id','type','p1','p2','p3','points','locked','hidden','title','isTemp','text','anchorX','anchorY','_editingInline','_qtTimeframe','_qtCycleLine','_qtCycleOpen','_qtTrueOpen','_qtTrueOpenSpan','_qtTrActive','_qtTier','_qtQLabel','_qtSsmt','_qtDir','_qtSmtf','_qtSmtfKind','_qtQsChartCol','_qtFullHeightBand','_qtQsRowLabel','_qtPrevHl','_qtPrevHlSpan','_qtSwingHl','_qtSwingSide','_qtSwingCrossed','arrowLeft','arrowRight','labelBg']);
  const baseDefaultsCache = {};
  function baseDefaults(type) {
    return baseDefaultsCache[type] || (baseDefaultsCache[type] = {
      title:'', color:type==='hline'||type==='hray'||type==='ray'||type==='vline'||type==='curve'||type==='brush'?'#2962ff':'#211f1d', borderColor:type==='position'?'#dce1e8':(type==='hline'||type==='hray'||type==='ray'||type==='vline'||type==='curve'||type==='brush')?'#2962ff':'#211f1d', borderEnabled:true, width:type==='brush'||type==='curve'?2:1, lineStyle:type==='position'?'dashed':'solid', strokeOpacity:type==='position'?90:100,
      fillEnabled:type==='brush'||type==='curve'?false:true, fillColor:type==='brush'?'#2962ff':'#916966', fillOpacity:type==='brush'?20:type==='fib'?20:32, profitColor:'#089981', profitOpacity:22, stopColor:'#f23645', stopOpacity:22, extend:'none', locked:false, anchored:false, showTime:true, smooth:5,
      fibTrendline:{ visible:true, color:'#787b86', width:1, style:'dashed', opacity:100 },
      reverse:false, showCoeffs:true, showPrices:true, coeffsAsPercents:false, horzLabelsAlign:'left', vertLabelsAlign:'middle', labelFontSize:12,
      middleLine:{ enabled:type === 'box', color:'#ffffff', width:1, style:'solid', opacity:50 }, text:'',
      textStyle:{ color:type==='text'||type==='vline'||type==='hline'||type==='hray'||type==='ray'?'#2962ff':type==='line'?'#211f1d':'#ffffff', opacity:100, size:type==='text'||type==='vline'?14:12, bold:false, italic:false, horizontal:type==='text'?'left':type==='vline'?'center':'right', vertical:type==='vline'?'middle':(type==='line'||type==='ray'||type==='hline'||type==='hray'?'above':'inside'), orientation:type==='vline'?'vertical':'horizontal', fillBackground:false, backgroundColor:'#2962ff', backgroundOpacity:25, drawBorder:false, borderColor:'#787b86', borderOpacity:100, borderWidth:1, borderStyle:'solid', wordWrap:false, wordWrapWidth:200 },
      stats:{price:false,percent:false,bars:false,time:false,middle:false},
      levels:[0,0.236,0.382,0.5,0.618,0.786,1], fibLevels:cloneFibLevels(), riskReward:2,
      side:'long', accountSize:25000, risk:100, riskDisplayMode:'money', compact:true, alwaysShowStats:false, _statsV2:true, showPriceLabels:true,
      vpRowLayout:'auto', vpRowSize:24, vpAutoFactor:2, vpValueAreaPct:70, vpMinVolFilter:0,
      vpVolumeMode:'total', vpColorMethod:'gradient', vpWidthPct:35, vpPlacement:'left', vpShowHistogram:true,
      vpShowPoc:true, vpNakedPoc:true, vpShowDeltaPoc:false, vpShowDevPoc:false, vpShowVa:true, vpShowVaFill:true,
      vpShowNodes:false, vpShowVwap:false, vpShowValues:false, vpShowLabels:true,
      vpExtendRight:false, vpExtendPocRight:false, vpExtendVaRight:false,
      vpVolColor:'#4f7cff', vpOutVolColor:'#434b5c', vpUpColor:'#00c896', vpDownColor:'#ff4976',
      vpOutsideOpacity:36, vpInsideOpacity:82, vpVaFillOpacity:8, vpBoxBgOpacity:0,
      vpPocColor:'#ffbe0b', vpPocOpacity:95, vpPocWidth:1, vpPocStyle:'solid',
      vpDeltaPocColor:'#00d2ff', vpDeltaPocOpacity:92, vpDeltaPocWidth:1, vpDeltaPocStyle:'dotted',
      vpVahColor:'#8b95a5', vpVahOpacity:92, vpVahWidth:1, vpVahStyle:'dashed',
      vpValColor:'#8b95a5', vpValOpacity:92, vpValWidth:1, vpValStyle:'dashed',
      vpVwapColor:'#f59e0b', vpVwapOpacity:90, vpVwapWidth:1, vpVwapStyle:'solid',
      visibility:defaultVis
    });
  }
  function fastNormalize(value) {
    const base = baseDefaults(value.type);
    const normalized = {
      ...base, ...value, borderColor:value.borderColor || value.color || base.borderColor,
      borderEnabled:value.borderEnabled !== false,
      stats:value.stats ? { ...base.stats, ...value.stats } : base.stats,
      fibTrendline:value.fibTrendline ? { ...base.fibTrendline, ...value.fibTrendline } : base.fibTrendline,
      fibLevels:Array.isArray(value.fibLevels) ? value.fibLevels.map((l,i)=>({ ...(DEFAULT_FIB_LEVELS[i]||{color:'#787b86',visible:true}), ...l })) : (Array.isArray(value.levels)&&value.type==='fib' ? value.levels.map((c,i)=>({ coeff:c, color:(DEFAULT_FIB_LEVELS.find(x=>x.coeff===c)||DEFAULT_FIB_LEVELS[i%DEFAULT_FIB_LEVELS.length]).color, visible:true })) : base.fibLevels),
      middleLine:value.middleLine ? { ...base.middleLine, ...value.middleLine } : base.middleLine,
      textStyle:value.textStyle ? { ...base.textStyle, ...value.textStyle } : base.textStyle,
      visibility:value.visibility ? Object.fromEntries(Object.entries(base.visibility).map(([k,v])=>[k,{ ...v, ...value.visibility?.[k] }])) : base.visibility
    };
    if(normalized.type==='position'&&!value._statsV2){
      normalized.alwaysShowStats=false;
      normalized._statsV2=true;
    }
    if(normalized.type==='position'&&normalized.p1&&normalized.p2&&!normalized.p3){
      const reward=normalized.p2.price-normalized.p1.price;
      normalized.p3={time:normalized.p2.time,price:normalized.p1.price-reward/Math.max(.1,normalized.riskReward)};
    }
    if(normalized.type==='position'&&!value.side&&normalized.p1&&normalized.p2){
      normalized.side=normalized.p2.price<normalized.p1.price?'short':'long';
    }
    return normalized;
  }
  function factoryDefaults(type) {
    const t = type === 'short_position' ? 'position' : type, b = baseDefaults(t);
    return {
      ...b,
      fibTrendline: { ...b.fibTrendline },
      fibLevels: cloneFibLevels(),
      middleLine: { ...b.middleLine },
      textStyle: { ...b.textStyle },
      stats: { ...b.stats },
      levels: [...b.levels],
      side: type === 'short_position' ? 'short' : 'long',
      visibility: Object.fromEntries(Object.entries(groups).map(([k, max]) => [k, { enabled: true, min: 1, max }]))
    };
  }
  function styleSlotKey(type, side) {
    if (type === 'short_position' || (type === 'position' && side === 'short')) return 'short_position';
    return type;
  }
  function readLastStyles() {
    if (typeof Workspace === 'undefined' || typeof Workspace.read !== 'function') return {};
    const raw = Workspace.read(LAST_STYLES_KEY, {});
    return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  }
  function rememberStyle(drawing) {
    if (!drawing || !drawing.type || typeof Workspace === 'undefined' || typeof Workspace.write !== 'function') return;
    const norm = normalize(drawing);
    const key = styleSlotKey(norm.type, norm.side);
    const clean = {};
    for (const [k, v] of Object.entries(norm)) {
      if (STYLE_STRIP_KEYS.has(k) || k.startsWith('_')) continue;
      clean[k] = typeof structuredClone === 'function' ? structuredClone(v) : JSON.parse(JSON.stringify(v));
    }
    const all = { ...readLastStyles(), [key]: clean };
    if (norm.type === 'position') all.position_shared = clean;
    Workspace.write(LAST_STYLES_KEY, all);
  }
  function resetStyle(type, side) {
    if (!type || typeof Workspace === 'undefined' || typeof Workspace.write !== 'function') return;
    const all = { ...readLastStyles() };
    delete all[styleSlotKey(type, side)];
    if (type === 'position' || type === 'short_position') delete all.position_shared;
    Workspace.write(LAST_STYLES_KEY, all);
  }
  function defaults(type, side) {
    const base = factoryDefaults(type);
    const all = readLastStyles();
    const key = styleSlotKey(type, side);
    const saved = all[key] || ((type === 'position' || type === 'short_position') ? all.position_shared : null);
    if (!saved || typeof saved !== 'object') return base;
    const merged = {
      ...base, ...saved,
      borderColor: saved.borderColor || saved.color || base.borderColor,
      borderEnabled: saved.borderEnabled !== false,
      stats: { ...base.stats, ...saved.stats },
      fibTrendline: { ...base.fibTrendline, ...saved.fibTrendline },
      fibLevels: Array.isArray(saved.fibLevels) ? saved.fibLevels.map((l,i)=>({ ...(DEFAULT_FIB_LEVELS[i]||{color:'#787b86',visible:true}), ...l })) : base.fibLevels,
      middleLine: { ...base.middleLine, ...saved.middleLine },
      textStyle: { ...base.textStyle, ...saved.textStyle },
      visibility: Object.fromEntries(Object.entries(base.visibility).map(([k,v])=>[k,{ ...v, ...saved.visibility?.[k] }])),
      text: ''
    };
    if (type === 'short_position' || side === 'short') merged.side = 'short';
    else if (type === 'position') merged.side = 'long';
    return merged;
  }
  function normalize(value) {
    const base = factoryDefaults(value.type);
    const normalized={ ...base, ...value, borderColor:value.borderColor || value.color || base.borderColor,
      borderEnabled:value.borderEnabled !== false,
      stats:{ ...base.stats, ...value.stats }, fibTrendline:{ ...base.fibTrendline, ...value.fibTrendline },
      fibLevels:Array.isArray(value.fibLevels) ? value.fibLevels.map((l,i)=>({ ...(DEFAULT_FIB_LEVELS[i]||{color:'#787b86',visible:true}), ...l })) : (Array.isArray(value.levels)&&value.type==='fib' ? value.levels.map((c,i)=>({ coeff:c, color:(DEFAULT_FIB_LEVELS.find(x=>x.coeff===c)||DEFAULT_FIB_LEVELS[i%DEFAULT_FIB_LEVELS.length]).color, visible:true })) : cloneFibLevels()),
      middleLine:{ ...base.middleLine, ...value.middleLine }, textStyle:{ ...base.textStyle, ...value.textStyle },
      visibility:Object.fromEntries(Object.entries(base.visibility).map(([k,v])=>[k,{ ...v, ...value.visibility?.[k] }])) };
    if(normalized.type==='position'&&!value._statsV2){
      normalized.alwaysShowStats=false;
      normalized._statsV2=true;
    }
    if(normalized.type==='position'&&normalized.p1&&normalized.p2&&!normalized.p3){
      const reward=normalized.p2.price-normalized.p1.price;
      normalized.p3={time:normalized.p2.time,price:normalized.p1.price-reward/Math.max(.1,normalized.riskReward)};
    }
    if(normalized.type==='position'&&!value.side&&normalized.p1&&normalized.p2){
      normalized.side=normalized.p2.price<normalized.p1.price?'short':'long';
    }
    return normalized;
  }
  const tfVisEntryCache = new Map();
  function getTfVisEntry(timeframe) {
    let entry = tfVisEntryCache.get(timeframe);
    if (entry !== undefined) return entry;
    entry = null;
    if (timeframe === 'D') entry = ['days', 1];
    else if (timeframe === 'W') entry = ['weeks', 1];
    else {
      const m = /^(\d+)([smhDWM])$/.exec(String(timeframe || ''));
      if (m) {
        const n = Number(m[1]), u = m[2];
        if (u === 's') entry = n < 60 ? ['seconds', n] : ['minutes', n / 60];
        else if (u === 'm') entry = n < 60 ? ['minutes', n] : n < 1440 ? ['hours', n / 60] : ['days', n / 1440];
        else if (u === 'h') entry = n <= 24 ? ['hours', n] : ['days', n / 24];
        else if (u === 'D') entry = ['days', n];
        else if (u === 'W') entry = ['weeks', n];
        else if (u === 'M') entry = ['months', n];
      }
    }
    tfVisEntryCache.set(timeframe, entry);
    return entry;
  }
  function visible(value, timeframe) {
    if(value.hidden||value._qtTimeframe&&value._qtTimeframe!==timeframe)return false;
    if(!value.visibility||value.visibility===defaultVis)return true;
    const entry = getTfVisEntry(timeframe);
    if (!entry) return true;
    const rule = value.visibility?.[entry[0]];
    return !rule || rule.enabled !== false && entry[1] >= rule.min && entry[1] <= rule.max;
  }
  function futureTimeAt(bars, fut, index, tfSec) {
    const lastIdx = bars.length - 1;
    if (!fut || !fut.length || index <= lastIdx) return bars[lastIdx].time + (index - lastIdx) * tfSec;
    const fi = index - bars.length;
    if (fi <= 0) return bars[lastIdx].time + (index - lastIdx) * (fut[0] - bars[lastIdx].time);
    const fLast = fut.length - 1;
    if (fi >= fLast) return fut[fLast] + (fi - fLast) * tfSec;
    const b = Math.floor(fi);
    return fut[b] + (fi - b) * (fut[b + 1] - fut[b]);
  }
  function logicalIndex(chart, time) {
    const bars = chart.bars;
    if (!bars.length) return null;
    const lastIdx = bars.length - 1;
    const lastT = bars[lastIdx].time;
    if (time < bars[0].time) return (time-bars[0].time)/chart.tfSeconds;
    if (time > lastT) {
      const fut = chart._futureTimes;
      if (fut && fut.length) {
        if (time === fut[0]) return bars.length;
        if (time < fut[0]) return lastIdx + (time - lastT) / (fut[0] - lastT);
        const fLast = fut.length - 1;
        if (time > fut[fLast]) return bars.length + fLast + (time - fut[fLast]) / chart.tfSeconds;
        let lo = 0, hi = fLast;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (fut[mid] < time) lo = mid + 1; else hi = mid; }
        if (!lo || fut[lo] === time) return bars.length + lo;
        return bars.length + lo - 1 + (time - fut[lo - 1]) / (fut[lo] - fut[lo - 1]);
      }
      return lastIdx + (time - lastT) / chart.tfSeconds;
    }
    let lo=0, hi=lastIdx;
    while (lo < hi) { const mid=(lo+hi)>>1; if (bars[mid].time < time) lo=mid+1; else hi=mid; }
    if (!lo || bars[lo].time === time) return lo;
    return lo-1+(time-bars[lo-1].time)/(bars[lo].time-bars[lo-1].time);
  }
  function timeAt(chart, index, continuous=false) {
    if (!chart.bars.length || !Number.isFinite(index)) return null;
    const fut = chart._futureTimes;
    if (continuous) {
      if (index > chart.bars.length - 1 && fut && fut.length) return futureTimeAt(chart.bars, fut, index, chart.tfSeconds);
      const base=Math.max(0,Math.min(chart.bars.length-1,Math.floor(index))),bar=chart.bars[base],next=chart.bars[base+1];
      return bar.time+(index-base)*(next?next.time-bar.time:chart.tfSeconds);
    }
    const rounded=Math.round(index);
    if (rounded >= 0 && rounded < chart.bars.length) return chart.bars[rounded].time;
    if (rounded >= chart.bars.length && fut && fut.length) {
      const fi = rounded - chart.bars.length;
      if (fi < fut.length) return fut[fi];
      return fut[fut.length - 1] + (fi - (fut.length - 1)) * chart.tfSeconds;
    }
    const edge=rounded < 0 ? 0 : chart.bars.length-1;
    return chart.bars[edge].time+(rounded-edge)*chart.tfSeconds;
  }
  function logicalToX(ts, logical) {
    if (logical === null || !Number.isFinite(logical)) return null;
    const i0 = Math.floor(logical), frac = logical - i0;
    if (Math.abs(frac) < 1e-6) return ts.logicalToCoordinate(i0);
    const x0 = ts.logicalToCoordinate(i0), x1 = ts.logicalToCoordinate(i0 + 1);
    if (Number.isFinite(x0) && Number.isFinite(x1)) return x0 + frac * (x1 - x0);
    return ts.logicalToCoordinate(Math.round(logical));
  }
  function point(chart, p) {
    const frame=chart._drawingFrameActive?chart._drawFrame:null;
    if(!frame){const logical=logicalIndex(chart,p.time);return {x:logical===null?null:logicalToX(chart.chart.timeScale(),logical),y:chart.series.priceToCoordinate(p.price)};}
    let x,y;
    if(frame.x.has(p.time))x=frame.x.get(p.time);
    else {
      let logical;
      if(frame.logicals.has(p.time))logical=frame.logicals.get(p.time);
      else {logical=logicalIndex(chart,p.time);if(frame.logicals.size>=65536)frame.logicals.clear();frame.logicals.set(p.time,logical);}
      x=logical===null?null:logicalToX(chart.chart.timeScale(),logical);frame.x.set(p.time,x);
    }
    if(frame.y.has(p.price))y=frame.y.get(p.price);
    else {y=chart.series.priceToCoordinate(p.price);frame.y.set(p.price,y);}
    return {x,y};
  }

  function fromPixel(chart, x, y, continuous=false) {
    const time=timeAt(chart,chart.chart.timeScale().coordinateToLogical(x),continuous);
    const price=chart.series.coordinateToPrice(y);
    return time !== null && Number.isFinite(price) ? {time,price} : null;
  }
  function constrainLinePoint(chart, anchor, targetPoint, pixel=null) {
    if (!anchor || !targetPoint) return targetPoint;
    const a=point(chart, anchor);
    const b=pixel && Number.isFinite(pixel.x) && Number.isFinite(pixel.y) ? pixel : point(chart, targetPoint);
    if (!a || !b || !Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) return targetPoint;
    const dx=b.x-a.x, dy=b.y-a.y;
    if (Math.hypot(dx, dy) < 1e-6) return {time:anchor.time, price:anchor.price};
    const angle=Math.round(Math.atan2(dy, dx)/(Math.PI/4))*(Math.PI/4);
    if (Math.abs(Math.sin(angle)) < 1e-6) return {time:targetPoint.time, price:anchor.price};
    if (Math.abs(Math.cos(angle)) < 1e-6) return {time:anchor.time, price:targetPoint.price};
    const ux=Math.cos(angle), uy=Math.sin(angle), proj=dx*ux+dy*uy;
    return fromPixel(chart, a.x+proj*ux, a.y+proj*uy) || targetPoint;
  }
  function rgba(color, opacity) {
    if (!/^#[0-9a-f]{6}$/i.test(color || '')) return color || '#211f1d';
    return `rgba(${parseInt(color.slice(1,3),16)},${parseInt(color.slice(3,5),16)},${parseInt(color.slice(5,7),16)},${Math.max(0,Math.min(100,opacity))/100})`;
  }
  function hex(color) {
    if (/^#[0-9a-f]{6}$/i.test(color || '')) return color;
    const match=/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/.exec(color || '');
    return match ? '#'+match.slice(1,4).map(v=>Number(v).toString(16).padStart(2,'0')).join('') : '#211f1d';
  }
  const dash = style => style === 'dashed' ? [7,5] : style === 'dotted' ? [2,3] : [];
  function curveControl(a, b, c) {
    if (!c) return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
    return { x: 2 * c.x - 0.5 * (a.x + b.x), y: 2 * c.y - 0.5 * (a.y + b.y) };
  }
  function curvePoint(a, ctrl, b, t) {
    const u = 1 - t;
    return {
      x: u * u * a.x + 2 * u * t * ctrl.x + t * t * b.x,
      y: u * u * a.y + 2 * u * t * ctrl.y + t * t * b.y
    };
  }
  function curveBounds(a, ctrl, b) {
    let left = Math.min(a.x, b.x), right = Math.max(a.x, b.x);
    let top = Math.min(a.y, b.y), bottom = Math.max(a.y, b.y);
    const dx = a.x - 2 * ctrl.x + b.x;
    if (Math.abs(dx) > 1e-9) {
      const tx = (a.x - ctrl.x) / dx;
      if (tx > 0 && tx < 1) { const px = curvePoint(a, ctrl, b, tx).x; if (px < left) left = px; if (px > right) right = px; }
    }
    const dy = a.y - 2 * ctrl.y + b.y;
    if (Math.abs(dy) > 1e-9) {
      const ty = (a.y - ctrl.y) / dy;
      if (ty > 0 && ty < 1) { const py = curvePoint(a, ctrl, b, ty).y; if (py < top) top = py; if (py > bottom) bottom = py; }
    }
    return { left, right, top, bottom };
  }
  function geometry(chart, value, preNorm=false) {
    const normalized=preNorm?value:fastNormalize(value);
    if (normalized.type==='text' && normalized.anchored && Number.isFinite(normalized.anchorX) && Number.isFinite(normalized.anchorY)) {
      const a={x:normalized.anchorX,y:normalized.anchorY};
      return { a, b:a, c:null, left:a.x, right:a.x, top:a.y, bottom:a.y };
    }
    const a=point(chart,normalized.p1),b=normalized.p2?point(chart,normalized.p2):a,c=normalized.p3?point(chart,normalized.p3):null;
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y) || (c && (!Number.isFinite(c.x) || !Number.isFinite(c.y)))) return null;
    if (value.type==='brush'&&value.points?.length) {
      const points=value.points.map(p=>point(chart,p)).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
      return { a,b,c,left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y)) };
    }
    if (normalized.type==='volume_profile'&&typeof VolumeProfile!=='undefined') {
      const prof=VolumeProfile.compute(chart,normalized);
      if (prof) {
        const ptHi=point(chart,{time:normalized.p1.time,price:prof.maxPrice}),ptLo=point(chart,{time:normalized.p1.time,price:prof.minPrice});
        if (Number.isFinite(ptHi.y)&&Number.isFinite(ptLo.y)) {
          return { a,b,c,left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(ptHi.y,ptLo.y),bottom:Math.max(ptHi.y,ptLo.y),_profile:prof };
        }
      }
    }
    if (normalized.type==='curve' && c) {
      const ctrl = curveControl(a, b, c);
      return { a, b, c, ...curveBounds(a, ctrl, b) };
    }
    return {
      a,b,c,
      left:c?Math.min(a.x,b.x,c.x):Math.min(a.x,b.x),
      right:c?Math.max(a.x,b.x,c.x):Math.max(a.x,b.x),
      top:c?Math.min(a.y,b.y,c.y):Math.min(a.y,b.y),
      bottom:c?Math.max(a.y,b.y,c.y):Math.max(a.y,b.y)
    };
  }
  function distance(x,y,a,b) {
    const dx=b.x-a.x,dy=b.y-a.y, t=Math.max(0,Math.min(1,((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy || 1)));
    return Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
  }
  function boxEdges(g) {
    return [
      {handle:'p1_time',x:g.a.x,y:(g.a.y+g.b.y)/2},
      {handle:'p2_time',x:g.b.x,y:(g.a.y+g.b.y)/2},
      {handle:'p1_price',x:(g.a.x+g.b.x)/2,y:g.a.y},
      {handle:'p2_price',x:(g.a.x+g.b.x)/2,y:g.b.y}
    ];
  }
  function resizeBox(value,handle,point) {
    const result=structuredClone(value),[key,axis]=handle.split('_');
    if(['p1','p2'].includes(key)&&['time','price'].includes(axis))result[key][axis]=point[axis];
    return result;
  }
  function positionHandles(g) {
    return [
      {handle:'p1',x:g.a.x,y:g.a.y},
      {handle:'p1_right',x:g.a.x+Math.max(30,g.b.x-g.a.x),y:g.a.y},
      {handle:'p2_price',x:g.a.x,y:g.b.y},
      {handle:'p3_price',x:g.a.x,y:g.c.y}
    ];
  }
  function smoothBrushPoints(rawPoints, smooth = 5) {
    const pts = rawPoints.filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (pts.length <= 2) return pts;
    const step = Math.max(1, Number(smooth) || 5);
    const sub = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const dx = pts[i].x - pts[i - 1].x, dy = pts[i].y - pts[i - 1].y;
      const len = Math.hypot(dx, dy);
      const count = Math.min(5, Math.floor(len / step));
      if (count > 1 && len > 0) {
        const ux = dx / len, uy = dy / len, seg = len / count;
        for (let k = 1; k < count; k++) sub.push({ x: pts[i - 1].x + ux * seg * k, y: pts[i - 1].y + uy * seg * k });
      }
      sub.push(pts[i]);
    }
    const out = new Array(sub.length);
    for (let r = 0; r < sub.length; r++) {
      let sx = 0, sy = 0;
      for (let k = 0; k < step; k++) {
        const a = sub[Math.max(r - k, 0)], b = sub[Math.min(r + k, sub.length - 1)];
        sx += a.x + b.x; sy += a.y + b.y;
      }
      out[r] = { x: sx * 0.5 / step, y: sy * 0.5 / step };
    }
    out.push(sub[sub.length - 1]);
    return out;
  }
  function wrapTextLines(ctx, text, maxWidth, approxCharW = 8) {
    const rawLines = String(text || '').split('\n');
    if (!maxWidth || maxWidth <= 0) return rawLines;
    const widthOf = s => ctx?.measureText ? measure(ctx, s).width : s.length * approxCharW;
    const out = [];
    for (const para of rawLines) {
      if (!para) { out.push(''); continue; }
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? line + ' ' + word : word;
        if (line && widthOf(test) > maxWidth) {
          out.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      out.push(line);
    }
    return out;
  }
  function textBoxSize(ctx, value) {
    const style = value.textStyle || {}, sz = style.size || 14, pad = sz / 6, lh = sz * 1.25;
    const wrapW = style.wordWrap ? (style.wordWrapWidth || 200) : 0;
    const lines = wrapW ? wrapTextLines(ctx, value.text || 'Text', wrapW, sz * 0.6) : String(value.text || 'Text').split('\n');
    const maxW = Math.max(wrapW, lines.reduce((m, l) => Math.max(m, ctx?.measureText ? measure(ctx, l).width : l.length * sz * 0.6), 0));
    return { lines, sz, pad, lh, boxW: maxW + pad * 2, boxH: lines.length * lh + pad * 2 };
  }
  function clipSegment(a, b, w, h) {
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return { a, b };
    const dx = b.x - a.x, dy = b.y - a.y;
    let t0 = 0, t1 = 1;
    for (const [p, q] of [[-dx, a.x], [dx, w - a.x], [-dy, a.y], [dy, h - a.y]]) {
      if (Math.abs(p) < 1e-9) { if (q < 0) return null; }
      else {
        const r = q / p;
        if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
        else { if (r < t0) return null; if (r < t1) t1 = r; }
      }
    }
    return { a: { x: a.x + t0 * dx, y: a.y + t0 * dy }, b: { x: a.x + t1 * dx, y: a.y + t1 * dy } };
  }
  function clipRay(a, b, w, h) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.hypot(dx, dy) < 1e-6) return null;
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) {
      return { a, b: { x: a.x + dx * 1000, y: a.y + dy * 1000 }, t0: 0, t1: 1000 };
    }
    let t0 = 0, t1 = Infinity;
    for (const [p, q] of [[-dx, a.x], [dx, w - a.x], [-dy, a.y], [dy, h - a.y]]) {
      if (Math.abs(p) < 1e-9) { if (q < 0) return null; }
      else {
        const r = q / p;
        if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
        else { if (r < t0) return null; if (r < t1) t1 = r; }
      }
    }
    if (!Number.isFinite(t1) || t1 < t0) return null;
    return { a: { x: a.x + t0 * dx, y: a.y + t0 * dy }, b: { x: a.x + t1 * dx, y: a.y + t1 * dy }, t0, t1 };
  }
  function plotRightOf(chart) {
    if (Number.isFinite(chart.plotRight)) return chart.plotRight;
    const cw = chart.container?.clientWidth;
    if (Number.isFinite(cw) && cw > 0) return Math.max(0, cw - (chart.chart?.priceScale?.('right')?.width?.() || 65));
    return Infinity;
  }
  function onHSeg(x, y, x1, x2, sy, tol = 6) {
    return Number.isFinite(sy) && Math.abs(y - sy) <= tol && x >= Math.min(x1, x2) - tol && x <= Math.max(x1, x2) + tol;
  }
  function onVSeg(x, y, sx, y1, y2, tol = 6) {
    return Number.isFinite(sx) && Math.abs(x - sx) <= tol && y >= Math.min(y1, y2) - tol && y <= Math.max(y1, y2) + tol;
  }
  function lineSegment(g, extend, width, plotBottom) {
    let a = { ...(g.a.x <= g.b.x ? g.a : g.b) }, b = { ...(g.a.x <= g.b.x ? g.b : g.a) };
    if (Math.abs(b.x - a.x) >= 1e-6) {
      const slope = (b.y - a.y) / (b.x - a.x);
      if (extend === 'left' || extend === 'both') {
        const x0 = Math.min(a.x, b.x), y0 = a.x <= b.x ? a.y : b.y;
        a = { x: 0, y: y0 - x0 * slope };
      }
      if (extend === 'right' || extend === 'both') {
        const x1 = Math.max(g.a.x, g.b.x), y1 = g.a.x >= g.b.x ? g.a.y : g.b.y;
        const maxX = Number.isFinite(width) && width > 0 ? width : x1;
        b = { x: maxX, y: y1 + (maxX - x1) * slope };
      }
    } else if (extend === 'both') {
      a = { x: a.x, y: 0 };
      b = { x: a.x, y: Number.isFinite(plotBottom) && plotBottom > 0 ? plotBottom : b.y };
    }
    return { a, b };
  }
  function hit(chart,value,x,y,selected=false) {
    if (!visible(value,chart.currentTimeframe)) return null;
    const g=geometry(chart,value);if(!g)return null;
    const pRight=plotRightOf(chart);
    const isTouch=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    const tol=isTouch?14:6,segTol=isTouch?14:7,handleTol=isTouch?22:9,bboxPad=isTouch?16:8;
    const pickClosestHandle=candidates=>{
      let best=null,bestDist=handleTol;
      for(const item of candidates){
        if(!item||!Number.isFinite(item.x)||!Number.isFinite(item.y))continue;
        const dist=Math.hypot(x-item.x,y-item.y);
        if(dist<bestDist){bestDist=dist;best=item.handle;}
      }
      return best;
    };
    if(value.type==='brush'){
      if(x<g.left-bboxPad||x>g.right+bboxPad||y<g.top-bboxPad||y>g.bottom+bboxPad)return null;
      const rawPts=(value.points||[]).map(p=>point(chart,p));
      const points=rawPts.length>5?smoothBrushPoints(rawPts,value.smooth??5):rawPts;
      for(let i=1;i<points.length;i++)if(distance(x,y,points[i-1],points[i])<segTol)return 'body';
      return null;
    }
    if(value.type==='vline') return Math.abs(x-g.a.x)<segTol ? 'body' : null;
    if(value.type==='volume_profile'){
      const midY=(g.top+g.bottom)/2, leftH=g.a.x<=g.b.x?'p1_time':'p2_time', rightH=leftH==='p1_time'?'p2_time':'p1_time';
      const vpHandle=pickClosestHandle([{handle:leftH,x:g.left,y:midY},{handle:rightH,x:g.right,y:midY}]);
      if(vpHandle)return vpHandle;
      if(onVSeg(x,y,g.left,g.top,g.bottom,tol)||onVSeg(x,y,g.right,g.top,g.bottom,tol)||onHSeg(x,y,g.left,g.right,g.top,tol)||onHSeg(x,y,g.left,g.right,g.bottom,tol))return 'body';
      const prof=g._profile;
      if(prof){
        const extRight=Number.isFinite(pRight)?Math.max(g.right,pRight):g.right;
        const pocEnd=(value.vpExtendRight||value.vpExtendPocRight||value.vpNakedPoc)?extRight:g.right;
        const vaEnd=(value.vpExtendRight||value.vpExtendVaRight)?extRight:g.right;
        const yOf=px=>point(chart,{time:value.p1.time,price:px}).y;
        if(value.vpShowPoc!==false&&onHSeg(x,y,g.left,pocEnd,yOf(prof.pocPrice),tol))return 'body';
        if(value.vpShowVa!==false&&(onHSeg(x,y,g.left,vaEnd,yOf(prof.vahPrice),tol)||onHSeg(x,y,g.left,vaEnd,yOf(prof.valPrice),tol)))return 'body';
        if(value.vpShowDeltaPoc&&onHSeg(x,y,g.left,value.vpExtendRight?extRight:g.right,yOf(prof.deltaPocPrice),tol))return 'body';
      }
      if((selected||isTouch)&&x>=g.left&&x<=g.right&&y>=g.top&&y<=g.bottom)return 'body';
      return null;
    }
    if (value.type==='position'&&g.c) {
      const posHit=pickClosestHandle([
        ...positionHandles(g),
        ...(value.p2?[{handle:'p2',x:g.b.x,y:g.b.y}]:[]),
        {handle:'p3',x:g.c.x,y:g.c.y}
      ]);
      if (posHit) return posHit;
    } else if (value.type==='box') {
      const boxHit=pickClosestHandle([
        {handle:'p1',x:g.a.x,y:g.a.y},
        ...(value.p2?[{handle:'p2',x:g.b.x,y:g.b.y}]:[]),
        {handle:'p1x_p2y',x:g.a.x,y:g.b.y},
        {handle:'p2x_p1y',x:g.b.x,y:g.a.y},
        ...boxEdges(g)
      ]);
      if (boxHit) return boxHit;
    } else {
      const stdHit=pickClosestHandle([
        {handle:'p1',x:g.a.x,y:g.a.y},
        ...(value.p2?[{handle:'p2',x:g.b.x,y:g.b.y}]:[]),
        ...((value.type==='position'||value.type==='curve')&&g.c?[{handle:'p3',x:g.c.x,y:g.c.y}]:[])
      ]);
      if (stdHit) return stdHit;
    }
    if(value.type === 'hline') return Math.abs(y-g.a.y)<segTol ? 'body' : null;
    if(value.type === 'hray') return Math.abs(y-g.a.y)<segTol && x>=g.a.x-tol ? 'body' : null;
    if(value.type === 'text') {
      const { pad, boxW, boxH } = textBoxSize(null, value);
      const tPad = isTouch ? 10 : 4;
      return x>=g.a.x-pad-tPad && x<=g.a.x+boxW+tPad && y>=g.a.y-pad-tPad && y<=g.a.y+boxH+tPad ? 'body' : null;
    }
    if(value.type === 'box') {
      const extL=value.extend==='left'||value.extend==='both',extR=value.extend==='right'||value.extend==='both';
      const bxL=extL?0:g.left,bxR=extR?(Number.isFinite(pRight)?Math.max(g.right,pRight):g.right):g.right;
      if(onHSeg(x,y,bxL,bxR,g.top,tol)||onHSeg(x,y,bxL,bxR,g.bottom,tol))return 'body';
      if((!extL&&onVSeg(x,y,g.left,g.top,g.bottom,tol))||(!extR&&onVSeg(x,y,g.right,g.top,g.bottom,tol)))return 'body';
      if(value.middleLine?.enabled&&onHSeg(x,y,bxL,bxR,(g.top+g.bottom)/2,tol))return 'body';
      if(selected&&value.fillEnabled!==false&&(value.fillOpacity??32)>0&&x>=bxL&&x<=bxR&&y>=g.top&&y<=g.bottom)return 'body';
      return null;
    }
    if(value.type === 'position') {
      const boxL=g.a.x,boxR=g.a.x+Math.max(30,g.b.x-g.a.x);
      if(isTouch){
        if(onHSeg(x,y,boxL,boxR,g.b.y,tol))return 'p2_price';
        if(g.c&&onHSeg(x,y,boxL,boxR,g.c.y,tol))return 'p3_price';
      }
      if(onHSeg(x,y,boxL,boxR,g.a.y,tol)||onHSeg(x,y,boxL,boxR,g.b.y,tol))return 'body';
      if(g.c&&onHSeg(x,y,boxL,boxR,g.c.y,tol))return 'body';
      if(onVSeg(x,y,boxL,g.top,g.bottom,tol)||onVSeg(x,y,boxR,g.top,g.bottom,tol))return 'body';
      if(selected&&x>=boxL&&x<=boxR&&y>=g.top&&y<=g.bottom)return 'body';
      return null;
    }
    if(value.type === 'measure') {
      const midX=(g.a.x+g.b.x)/2,midY=(g.a.y+g.b.y)/2;
      if(onHSeg(x,y,g.left,g.right,g.top,tol)||onHSeg(x,y,g.left,g.right,g.bottom,tol)||onVSeg(x,y,g.left,g.top,g.bottom,tol)||onVSeg(x,y,g.right,g.top,g.bottom,tol))return 'body';
      if(onHSeg(x,y,g.left,g.right,midY,tol)||onVSeg(x,y,midX,g.top,g.bottom,tol))return 'body';
      return null;
    }
    if(value.type === 'fib') {
      if(value.fibTrendline?.visible!==false&&distance(x,y,g.a,g.b)<segTol)return 'body';
      const extL=value.extend==='left'||value.extend==='both',extR=value.extend==='right'||value.extend==='both';
      const fxL=extL?0:g.left,fxR=extR?(Number.isFinite(pRight)?Math.max(g.right,pRight):g.right):g.right;
      const baseY=value.reverse?g.a.y:g.b.y,endY=value.reverse?g.b.y:g.a.y;
      const levels=(value.fibLevels||cloneFibLevels()).filter(l=>l&&l.visible!==false&&Number.isFinite(Number(l.coeff)));
      for(const lv of levels){
        if(onHSeg(x,y,fxL,fxR,baseY+(endY-baseY)*Number(lv.coeff),tol))return 'body';
      }
      if(isTouch&&selected&&x>=fxL&&x<=fxR&&y>=g.top&&y<=g.bottom)return 'body';
      return null;
    }
    if(value.type === 'line') {
      if(value.axis === 'vertical') return Math.abs(x-g.a.x)<segTol ? 'body' : null;
      const seg=lineSegment(g,value.extend,Number.isFinite(pRight)?pRight:g.right,chart.plotBottom??((chart.plotHeight??0)-26));
      return distance(x,y,seg.a,seg.b)<segTol ? 'body' : null;
    }
    if(value.type === 'curve') {
      if(x<g.left-bboxPad||x>g.right+bboxPad||y<g.top-bboxPad||y>g.bottom+bboxPad)return null;
      const ctrl=curveControl(g.a,g.b,g.c);
      let prev=g.a;
      const steps=28;
      for(let i=1;i<=steps;i++){
        const cur=curvePoint(g.a,ctrl,g.b,i/steps);
        if(distance(x,y,prev,cur)<segTol)return 'body';
        prev=cur;
      }
      return null;
    }
    if(value.type === 'ray') {
      const seg=clipRay(g.a,g.b,Number.isFinite(pRight)?pRight:g.right,chart.plotBottom??((chart.plotHeight??0)-26));
      return seg ? (distance(x,y,seg.a,seg.b)<segTol ? 'body' : null) : (distance(x,y,g.a,g.b)<segTol ? 'body' : null);
    }
    return distance(x,y,g.a,g.b)<segTol ? 'body' : null;
  }
  function inRect(chart,value,rect) {
    if (!visible(value,chart.currentTimeframe)) return false;
    const g=geometry(chart,value);if(!g)return false;
    const rLeft=Math.min(rect.left,rect.right),rRight=Math.max(rect.left,rect.right);
    const rTop=Math.min(rect.top,rect.bottom),rBottom=Math.max(rect.top,rect.bottom);
    if(value.type==='hline') return g.a.y>=rTop && g.a.y<=rBottom;
    if(value.type==='hray') return g.a.y>=rTop && g.a.y<=rBottom && g.a.x<=rRight;
    if(value.type==='ray') {
      const rw=rRight-rLeft,rh=rBottom-rTop;
      return !!clipRay({x:g.a.x-rLeft,y:g.a.y-rTop},{x:g.b.x-rLeft,y:g.b.y-rTop},rw,rh);
    }
    if(value.type==='vline') return g.a.x>=rLeft && g.a.x<=rRight;
    if(value.type==='text'){
      const st=value.textStyle||{},sz=st.size||14,pad=sz/6,lh=sz*1.25;
      const lines=String(value.text||'Text').split('\n');
      const maxLen=lines.reduce((m,l)=>Math.max(m,l.length),0);
      const w=(st.wordWrap?Math.min(st.wordWrapWidth||200,maxLen*sz*0.6):maxLen*sz*0.6)+pad*2;
      const h=lines.length*lh+pad*2;
      return !(g.a.x+w<rLeft || g.a.x-pad>rRight || g.a.y+h<rTop || g.a.y-pad>rBottom);
    }
    return !(g.right<rLeft || g.left>rRight || g.bottom<rTop || g.top>rBottom);
  }
  const textMetricsCache=new Map();
  if(typeof document!=='undefined')document.fonts?.addEventListener?.('loadingdone',()=>textMetricsCache.clear());
  function measure(ctx,text){
    const key=[ctx.font,ctx.textBaseline,ctx.fontKerning,ctx.fontStretch,ctx.fontVariantCaps,ctx.letterSpacing,ctx.wordSpacing,ctx.direction,String(text)].join('\u0001');
    let metrics=textMetricsCache.get(key);
    if(!metrics){metrics=ctx.measureText(text);if(textMetricsCache.size>=8192)textMetricsCache.delete(textMetricsCache.keys().next().value);textMetricsCache.set(key,metrics);}
    return metrics;
  }
  function getVisibleTimeBounds(chart) {
    const bars = chart.bars;
    if (!Array.isArray(bars) || bars.length <= 2) return null;
    const frame = chart._drawingFrameActive ? chart._drawFrame : null;
    if (frame && frame.visTimeBounds !== undefined) return frame.visTimeBounds;
    const ts = chart.chart?.timeScale?.();
    const range = ts?.getVisibleLogicalRange?.();
    if (!range || !Number.isFinite(range.from) || !Number.isFinite(range.to)) {
      if (frame) frame.visTimeBounds = null;
      return null;
    }
    const m = chart._drawMetrics;
    const axisW = m ? m.axisW : (chart.chart?.priceScale?.('right')?.width?.() || 65);
    const width = Math.max(1, m ? m.width : ((chart.container?.clientWidth || 1000) - axisW));
    const span = Math.max(1, range.to - range.from);
    const padBars = Math.max(32, Math.ceil((300 / width) * span));
    const tfSec = Number(chart.tfSeconds) > 0 ? chart.tfSeconds : Math.max(1, bars[1].time - bars[0].time);
    const minIdx = Math.floor(range.from) - padBars;
    const maxIdx = Math.ceil(range.to) + padBars;
    const lastIdx = bars.length - 1;
    const minTime = minIdx >= 0
      ? (minIdx <= lastIdx ? bars[minIdx].time : futureTimeAt(bars, chart._futureTimes, minIdx, tfSec))
      : bars[0].time + minIdx * tfSec;
    const maxTime = maxIdx <= lastIdx
      ? (maxIdx >= 0 ? bars[maxIdx].time : bars[0].time + maxIdx * tfSec)
      : futureTimeAt(bars, chart._futureTimes, maxIdx, tfSec);
    const bounds = (Number.isFinite(minTime) && Number.isFinite(maxTime)) ? { minTime, maxTime } : null;
    if (frame) frame.visTimeBounds = bounds;
    return bounds;
  }
  let _lastBgHex = '', _lastBgDark = false;
  function isDarkBackground(chart) {
    const bgHex = String(chart?.appearance?.bg || chart?.config?.bg || '').trim();
    if (bgHex === _lastBgHex) return _lastBgDark;
    _lastBgHex = bgHex;
    const m = /^#([0-9a-f]{6})$/i.exec(bgHex);
    _lastBgDark = Boolean(m && (0.2126 * parseInt(m[1].slice(0, 2), 16) + 0.7152 * parseInt(m[1].slice(2, 4), 16) + 0.0722 * parseInt(m[1].slice(4, 6), 16)) / 255 < 0.24);
    return _lastBgDark;
  }
  function resolveStroke(chart, d) {
    const isQtAuto = Boolean(d._qtCycleLine || d._qtCycleOpen || d._qtTrueOpen || d._qtTrueOpenSpan || d._qtSsmt || d._qtSmtf || d._qtQsCell || d._qtQsRowLabel || d._qtFullHeightBand || d._qtPrevHl || d._qtSwingHl || d._qtSd || d._qtTpd || d._qtQLabel);
    const isMob = typeof window !== 'undefined' && Boolean(window.QT_IOS_MOBILE);
    const isDarkBg = !isQtAuto && isDarkBackground(chart);
    const isDefaultDarkInk = c => { const s = String(c || '').trim().toLowerCase(); return s === '#211f1d' || s === '#202020'; };
    const isDefaultLightInk = c => { const s = String(c || '').trim().toLowerCase(); return s === '#ffffff' || s === '#fff' || s === '#f8fafc' || s === '#f8f9fa'; };
    const hasDarkTextBg = Boolean(
      d.type === 'text' &&
      d.textStyle?.fillBackground &&
      Number(d.textStyle?.backgroundOpacity ?? 25) >= 45 &&
      /^#([0-9a-f]{6})$/i.test(String(d.textStyle?.backgroundColor || '').trim()) &&
      ((m => (0.2126 * parseInt(m[1].slice(0, 2), 16) + 0.7152 * parseInt(m[1].slice(2, 4), 16) + 0.0722 * parseInt(m[1].slice(4, 6), 16)) / 255 < 0.32)(/^#([0-9a-f]{6})$/i.exec(String(d.textStyle.backgroundColor).trim())))
    );
    const rawBorder = d.borderColor || d.color || '#211f1d';
    const borderColor = isDarkBg && isDefaultDarkInk(rawBorder) ? '#2962ff' : rawBorder;
    const hasLegacyBrownHex = !isQtAuto && String(d.fillColor || '').trim().toLowerCase() === '#916966';
    const isLegacyBrownBox = hasLegacyBrownHex && d.type === 'box';
    const isLegacyBrownFill = hasLegacyBrownHex && (d.type === 'box' || d.type === 'fib' || d.type === 'measure');
    const isDefaultBrownBox = isDarkBg && isLegacyBrownBox;
    const isMobileLightBrownBox = isMob && !isDarkBg && isLegacyBrownBox;
    const fillColor = ((isDarkBg || isMob) && isLegacyBrownFill) ? '#2962ff' : d.fillColor;
    const fillOpacity = isDefaultBrownBox
      ? (d.fillOpacity === 32 ? 26 : d.fillOpacity)
      : (isMobileLightBrownBox ? (d.fillOpacity === 32 ? 16 : d.fillOpacity) : d.fillOpacity);
    const rawTextCol = d.textStyle?.color ?? d.textColor;
    const textColor = isDarkBg && isDefaultDarkInk(rawTextCol)
      ? '#f8fafc'
      : (isMob && !isQtAuto && !isDarkBg && !hasDarkTextBg && isDefaultLightInk(rawTextCol) ? '#09090b' : rawTextCol);
    const dpr = (typeof window !== 'undefined' && Number(window.devicePixelRatio) > 0) ? Number(window.devicePixelRatio) : 1;
    const crispWidth = w => {
      const n = Number(w);
      if (isQtAuto) return n > 0 && n < 1 ? n : n <= 1 ? (Math.max(1, Math.floor(dpr)) / dpr) : n * 0.85;
      if (n > 0 && n < 1) return Math.max(0.5 / dpr, n);
      const cssW = !Number.isFinite(n) || n <= 1 ? (isMob ? 1.5 : 1) : n;
      return Math.max(1, Math.floor(cssW * dpr)) / dpr;
    };
    return { isQtAuto, isDarkBg, isMob, borderColor, fillColor, fillOpacity, textColor, lineWidth: crispWidth(d.width ?? 1), crispWidth };
  }
  function draw(ctx, chart, raw, pass = 'all') {
    if(pass==='bg'&&['line','ray','hline','hray','vline','curve','text'].includes(raw.type))return;
    const cache=chart._drawingFrameActive?chart._drawFrame?.normalized:null;
    let d=cache?.get(raw);if(!d){d=fastNormalize(raw);cache?.set(raw,d);}
    if(!visible(d,chart.currentTimeframe))return;
    if(chart.bars?.length>2){
      const tp=d.type;
      let canCull=false,singleT=false;
      if(tp==='vline'){canCull=true;singleT=true;}
      else if(tp==='hray'){
        const bounds=getVisibleTimeBounds(chart);
        if(bounds&&Number.isFinite(d.p1?.time)&&d.p1.time>bounds.maxTime)return;
      }
      else if(tp==='line'){
        if(d.axis==='vertical'){canCull=true;singleT=true;}
        else if(!d.extend||d.extend==='none')canCull=true;
      }else if(tp==='box'&&(!d.extend||d.extend==='none')){
        canCull=true;
      }else if(tp==='text'&&!d.anchored&&d.textStyle?.pine){
        canCull=true;singleT=!d._qtTrueOpenSpan;
      }
      if(canCull){
        const bounds=getVisibleTimeBounds(chart);
        if(bounds){
          const t1=d._qtTrueOpenSpan?d._qtTrueOpenSpan.x1:d.p1?.time;
          const t2=d._qtTrueOpenSpan?d._qtTrueOpenSpan.x2:((!singleT&&d.p2)?d.p2.time:t1);
          if(Number.isFinite(t1)&&Number.isFinite(t2)){
            if((t1>=t2?t1:t2)<bounds.minTime||(t1<=t2?t1:t2)>bounds.maxTime)return;
          }
        }
      }
    }
    const g=geometry(chart,d,true);if(!g)return;
    const drawBg = pass === 'all' || pass === 'bg';
    const drawFg = pass === 'all' || pass === 'fg';
    const m=chart._drawMetrics;
    const axisW=m?m.axisW:(chart.chart?.priceScale?.('right')?.width?.()||65);
    const width=m?m.width:(chart.container.clientWidth-axisW);
    const plotBottom=m?m.plotBottom:((chart.plotHeight??chart.container.clientHeight)-26);
    if(d.type === 'line') {
      if(d.axis === 'vertical') {
        if(g.a.x < -2 || g.a.x > width + 2) return;
      } else if((!d.extend || d.extend === 'none') && (g.right < -40 || g.left > width + 40)) {
        return;
      }
    } else if (d.type === 'curve' && (g.right < -40 || g.left > width + 40 || g.bottom < -40 || g.top > plotBottom + 40)) {
      return;
    } else if(d.type === 'text' && d.textStyle?.pine) {
      if(!d._qtTrueOpenSpan && (g.a.x < -120 || g.a.x > width + 120 || g.a.y < -80 || g.a.y > plotBottom + 80)) return;
      if(d._qtTrueOpenSpan && (g.a.y < -80 || g.a.y > plotBottom + 80)) return;
    }
    // Empty boxes wholly outside the pane cannot contribute pixels or labels.
    if (d.type === 'box' && d._qtFullHeightBand) {
      if ((!d.extend || d.extend === 'none') && (g.right < -256 || g.left > width + 256)) return;
    } else if (d.type === 'box' && d._qtQsCell) {
      if (g.right < -64 || g.left > width + 64) return;
    } else if (d.type === 'volume_profile') {
      const extAny = d.vpExtendRight || d.vpExtendPocRight || d.vpExtendVaRight || d.vpNakedPoc;
      if (!extAny && (g.right < -128 || g.left > width + 128 || g.bottom < -128 || g.top > plotBottom + 128)) return;
    } else if (d.type === 'box' && !d.text && (!d.extend || d.extend === 'none') && (g.right < -256 || g.left > width + 256 || g.bottom < -128 || g.top > plotBottom + 128)) {
      return;
    }
    let {left,right,top,bottom}=g;
    if (d._qtFullHeightBand) { top = 0; bottom = plotBottom; }
    if (d.type === 'hline') { left = 0; right = width; }
    if (d.type === 'hray') { left = g.a.x; right = width; }
    if(d.extend === 'left' || d.extend === 'both') left=0;
    if(d.extend === 'right' || d.extend === 'both') right=width;
    ctx.save();
    const isRealCanvas = typeof HTMLCanvasElement !== 'undefined' && ctx.canvas instanceof HTMLCanvasElement;
    const dpr = (typeof window !== 'undefined' && Number(window.devicePixelRatio) > 0) ? Number(window.devicePixelRatio) : 1;
    const snap = (v, lw = ctx.lineWidth) => {
      if (!isRealCanvas || !Number.isFinite(v)) return v;
      const phys = Math.max(1, Math.round((Number(lw) || (1 / dpr)) * dpr));
      return phys % 2 === 1 ? (Math.floor(v * dpr + 1e-5) + 0.5) / dpr : Math.round(v * dpr) / dpr;
    };
    const resolved = resolveStroke(chart, d);
    const effBorderColor = resolved.borderColor;
    const effFillColor = resolved.fillColor;
    const effFillOpacity = resolved.fillOpacity;
    const effTextOp = Number(d.textStyle?.opacity ?? 100);
    const effTextColor = effTextOp < 100 ? rgba(hex(resolved.textColor), effTextOp) : resolved.textColor;
    const crispW = resolved.crispWidth;
    const haloCol = chart.config?.bg || chart.appearance?.bg || '#131722';
    const qtText = (t, x, y) => {
      if (!chart._isDragging && !chart._viewportMoving && (d._qtQLabel || d._qtTrueOpen || d._qtSsmt || d._qtPrevHl || d._qtSd || d._qtTpd || d._qtSwingHl) && !d.labelBg && ctx.strokeText) {
        ctx.save(); ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = haloCol; ctx.strokeText(t, x, y); ctx.restore();
      }
      ctx.fillText(t, x, y);
    };
    ctx.strokeStyle=rgba(effBorderColor,d.strokeOpacity);ctx.lineWidth=crispW(d.width);ctx.setLineDash(d._qtCycleLine&&d.lineStyle==='dotted'?[1,4]:dash(d.lineStyle));
    const line=(x1,y1,x2,y2)=>{
      let ax=x1,ay=y1,bx=x2,by=y2;
      if(isRealCanvas){
        if(Math.abs(ay-by)<0.05){const sy=snap(ay,ctx.lineWidth);ay=sy;by=sy;}
        if(Math.abs(ax-bx)<0.05){const sx=snap(ax,ctx.lineWidth);ax=sx;bx=sx;}
      }
      ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
    };
    const gappedHLine=(x1,x2,y,gapL,gapR)=>{
      if(!Number.isFinite(gapL)||!Number.isFinite(gapR)||gapR<=x1||gapL>=x2){line(x1,y,x2,y);return;}
      if(gapL>x1+1)line(x1,y,gapL,y);
      if(x2>gapR+1)line(gapR,y,x2,y);
    };
    const gappedSegLine=(ax,ay,bx,by,gapCenter,gapHalf)=>{
      const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);
      if(len<1e-6||!Number.isFinite(gapCenter)||!Number.isFinite(gapHalf)||gapHalf<=0){line(ax,ay,bx,by);return;}
      const g0=gapCenter-gapHalf,g1=gapCenter+gapHalf;
      if(g1<=0||g0>=len){line(ax,ay,bx,by);return;}
      const ux=dx/len,uy=dy/len;
      if(g0>1)line(ax,ay,ax+ux*g0,ay+uy*g0);
      if(len>g1+1)line(ax+ux*g1,ay+uy*g1,bx,by);
    };
    const textSpanOf=(text,st,fallbackSz=12)=>{
      const sz=st?.size||fallbackSz;
      const fam=st?.fontFamily==='monospace'?"'JetBrains Mono', monospace":DEFAULT_FONT;
      ctx.save();
      ctx.font=`${st?.italic?'italic ':''}${st?.bold?'bold ':''}${sz}px ${fam}`;
      const rows=String(text).split('\n');
      const maxW=rows.reduce((m,t)=>Math.max(m,ctx.measureText?measure(ctx,t).width:t.length*sz*0.6),0);
      ctx.restore();
      return maxW;
    };
    const INLINE_GAP=6,EDGE_INSET=12;
    const fmtComma=(val,dec)=>Number(val).toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec});
    const midOffsetY=text=>{
      if(!text||!ctx.measureText)return 0;
      const met=measure(ctx,String(text));
      return (Number.isFinite(met.actualBoundingBoxAscent)&&Number.isFinite(met.actualBoundingBoxDescent))?(met.actualBoundingBoxAscent-met.actualBoundingBoxDescent)*0.5:0;
    };
    const inlineHRange=(horiz,anchorX,maxW,pad=INLINE_GAP)=>
      horiz==='left'?{gapL:anchorX-pad,gapR:anchorX+maxW+pad}:
      horiz==='right'?{gapL:anchorX-maxW-pad,gapR:anchorX+pad}:
      {gapL:anchorX-maxW*0.5-pad,gapR:anchorX+maxW*0.5+pad};
    if(d.type==='curve'){
      if(drawFg){
        const ctrl=curveControl(g.a,g.b,g.c);
        ctx.lineCap='round';ctx.lineJoin='round';
        ctx.beginPath();
        ctx.moveTo(g.a.x,g.a.y);
        ctx.quadraticCurveTo(ctrl.x,ctrl.y,g.b.x,g.b.y);
        ctx.stroke();
      }
    } else if(d.type==='brush'){
      const points=smoothBrushPoints((d.points||[]).map(p=>point(chart,p)), d.smooth??5);
      if(points.length){
        ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash([]);ctx.beginPath();
        points.forEach((p,i)=>{if(i)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);});
        if(drawBg&&d.fillEnabled&&points.length>2){ctx.fillStyle=rgba(d.fillColor,d.fillOpacity??20);ctx.fill();}
        if(drawFg)ctx.stroke();
      }
    } else if(d.type==='vline') {
      if(drawFg&&g.a.x >= -2 && g.a.x <= width + 2) {
        line(g.a.x,0,g.a.x,plotBottom);
        if(d.text){
          const style=d.textStyle||{},sz=style.size||14;
          const family=style.fontFamily==='monospace'?"'JetBrains Mono', monospace":DEFAULT_FONT;
          ctx.save();
          ctx.font=`${style.italic?'italic ':''}${style.bold?'bold ':''}${sz}px ${family}`;
          ctx.fillStyle=effTextColor||effBorderColor||'#2962ff';
          ctx.setLineDash([]);
          const lines=String(d.text).split('\n'),lh=sz*1.25;
          const vy=style.vertical==='top'?12:style.vertical==='bottom'?plotBottom-12:plotBottom/2;
          if((style.orientation||'vertical')==='vertical'){
            ctx.translate(g.a.x,vy);
            ctx.rotate(-Math.PI/2);
            ctx.textAlign=style.vertical==='top'?'right':style.vertical==='bottom'?'left':'center';
            ctx.textBaseline=style.horizontal==='left'?'bottom':style.horizontal==='right'?'top':'middle';
            const offY=style.horizontal==='left'?-5:style.horizontal==='right'?5:0;
            lines.forEach((t,i)=>ctx.fillText(t,0,offY+(i-(lines.length-1)/2)*lh));
          } else {
            ctx.textAlign=style.horizontal==='left'?'right':style.horizontal==='right'?'left':'center';
            ctx.textBaseline=style.vertical==='top'?'top':style.vertical==='bottom'?'bottom':'middle';
            const offX=style.horizontal==='left'?-6:style.horizontal==='right'?6:0;
            lines.forEach((t,i)=>ctx.fillText(t,g.a.x+offX,vy+i*lh));
          }
          ctx.restore();
        }
      }
      ctx.restore();return;
    } else if(d.type === 'line') {
      if(!drawFg){ctx.restore();return;}
      if(d.axis==='vertical') {
        line(g.a.x,0,g.a.x,plotBottom);ctx.restore();return;
      }
      let a={...(g.a.x <= g.b.x ? g.a : g.b)},b={...(g.a.x <= g.b.x ? g.b : g.a)};
      if (Math.abs(b.x-a.x) >= 1e-6) {
        const slope=(b.y-a.y)/(b.x-a.x);
        if(d.extend === 'left' || d.extend === 'both'){const x=Math.min(a.x,b.x);const y=a.x<=b.x?a.y:b.y;a={x:0,y:y-x*slope};}
        if(d.extend === 'right' || d.extend === 'both'){const x=Math.max(g.a.x,g.b.x);const y=g.a.x>=g.b.x?g.a.y:g.b.y;b={x:width,y:y+(width-x)*slope};}
      } else if (d.extend === 'both') {
        a={x:a.x,y:0};
        b={x:a.x,y:plotBottom};
      }
      if (d.text && d.textStyle?.inlineOnLine) {
        const style=d.textStyle,family=style.fontFamily==='monospace'?"'JetBrains Mono', monospace":DEFAULT_FONT;
        const dx=b.x-a.x,dy=b.y-a.y,segLen=Math.hypot(dx,dy),pos=style.inlinePos||'center';
        const fontStr=sz=>`${style.italic?'italic ':''}${style.bold?'bold ':''}${sz}px ${family}`;
        let baseSz=style.size||11;
        if(d._qtTrueOpen){
          if(!d._qtTrActive&&segLen<34){line(a.x,a.y,b.x,b.y);ctx.restore();return;}
          if(d._qtTier<=0)baseSz=Math.min(baseSz,9.5);
          else if(d._qtTier===1)baseSz=Math.min(baseSz,10);
        }
        ctx.font=fontStr(baseSz);
        let tw=measure(ctx,d.text).width,padX=INLINE_GAP;
        let tx=(a.x+b.x)/2,ty=(a.y+b.y)/2,angle=segLen>1e-6?(Math.abs(dx)<1e-3&&dy>0?-Math.PI/2:Math.atan2(dy,dx)):0;
        if (Math.abs(dy) < 1e-3 && (pos === 'left' || pos === 'right' || d._qtTrueOpen)) {
          if(pos==='left'){
            const startX=a.x<EDGE_INSET&&b.x>tw+EDGE_INSET*2?EDGE_INSET:a.x;
            tx=startX+tw/2;
          }else if(pos==='right'){
            const endX=b.x>width-EDGE_INSET&&a.x<width-tw-EDGE_INSET*2?width-EDGE_INSET:b.x;
            tx=endX-tw/2;
          }else{
            const visA=Math.max(EDGE_INSET,a.x),visB=Math.min(width-EDGE_INSET,b.x);
            tx=visB-visA>tw+INLINE_GAP*2?(visA+visB)/2:(a.x+b.x)/2;
          }
          ty=a.y;angle=0;
          const trBoxes=d._qtTrueOpen&&Array.isArray(chart._qtTrBoxes)?chart._qtTrBoxes:null;
          if(trBoxes){
            const halfH=baseSz*0.6+2;
            const hits=cx=>trBoxes.find(bx=>!(cx+tw/2+3<bx.x1||cx-tw/2-3>bx.x2||ty+halfH<bx.y1||ty-halfH>bx.y2));
            let hitBox=hits(tx),guard=0;
            while(hitBox&&guard++<6){
              const shifted=hitBox.x2+tw/2+8;
              if(shifted+tw/2<=Math.min(width-4,b.x+(d._qtTrActive?36:2))){tx=shifted;hitBox=hits(tx);}
              else break;
            }
            if(hitBox){
              if(!d._qtTrActive&&(d._qtTier??0)<=1){line(a.x,a.y,b.x,b.y);ctx.restore();return;}
              ty+=halfH*2+2;
              line(a.x,a.y,b.x,b.y);
              trBoxes.push({x1:tx-tw/2-2,y1:ty-halfH,x2:tx+tw/2+2,y2:ty+halfH});
              ctx.save();ctx.translate(tx,ty);ctx.setLineDash([]);ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=style.color;ctx.fillText(d.text,0,0);ctx.restore();ctx.restore();return;
            }
            trBoxes.push({x1:tx-tw/2-2,y1:ty-halfH,x2:tx+tw/2+2,y2:ty+halfH});
          }
          const gL=tx-tw/2-padX,gR=tx+tw/2+padX;
          if(gL>a.x+2)line(a.x,a.y,Math.min(b.x,gL),a.y);
          if(b.x>gR+2)line(Math.max(a.x,gR),a.y,b.x,b.y);
        } else {
          if (segLen < 10) { line(a.x,a.y,b.x,b.y); ctx.restore(); return; }
          let maxSz = baseSz;
          const drawn = Array.isArray(chart._qtSsmtDrawn) ? chart._qtSsmtDrawn : null;
          if (drawn && drawn.length) {
            let minDist = Infinity;
            for (let i = 0; i < drawn.length; i++) {
              const dist = Math.hypot(tx - drawn[i].mx, ty - drawn[i].my);
              if (dist < minDist) minDist = dist;
            }
            if (minDist < 44 && segLen < 95) maxSz = Math.min(maxSz, Math.max(7.5, minDist * 0.22));
            else if (minDist < 28) maxSz = Math.min(maxSz, 9.5);
          }
          const fitSz = Math.min(maxSz, baseSz * (segLen * 0.52) / Math.max(1, tw));
          if (fitSz >= 8) {
            const sz = Math.round(fitSz * 2) / 2;
            if (sz !== baseSz) { ctx.font = fontStr(sz); tw = measure(ctx,d.text).width; }
            const gapRatio = (tw / 2 + padX) / segLen;
            let chosenT = 0.5;
            if (drawn && drawn.length) {
              const candidates = [0.5, 0.35, 0.65, 0.26, 0.74];
              for (let c = 0; c < candidates.length; c++) {
                const tCand = candidates[c];
                if (tCand - gapRatio < 0.08 || tCand + gapRatio > 0.92) continue;
                const cx = a.x + dx * tCand, cy = a.y + dy * tCand;
                const clash = drawn.some(p => Math.hypot(cx - p.x, cy - p.y) < (tw + (p.w || tw)) * 0.38 && Math.abs((cx - p.x) * (-dy / segLen) + (cy - p.y) * (dx / segLen)) < sz + 3);
                if (!clash) { chosenT = tCand; break; }
              }
            }
            tx = a.x + dx * chosenT;
            ty = a.y + dy * chosenT;
            const t0 = chosenT - gapRatio, t1 = chosenT + gapRatio;
            line(a.x, a.y, a.x + dx * t0, a.y + dy * t0);
            line(a.x + dx * t1, a.y + dy * t1, b.x, b.y);
          } else {
            // Short SSMT: keep 100% of the SSMT line unbroken and place compact label cleanly outside the line
            line(a.x, a.y, b.x, b.y);
            const sz = segLen < 28 ? 7.5 : 8;
            ctx.font = fontStr(sz);
            tw = measure(ctx,d.text).width;
            const sign = d._qtDir === 1 ? -1 : 1;
            const nx = dy / segLen, ny = -dx / segLen;
            const basePerp = sz * 0.65 + 2.5;
            const midX = (a.x + b.x) / 2, midY = (a.y + b.y) / 2;
            const clampPt = (px, py) => {
              if (width > tw + 12 && plotBottom > 30) {
                px = Math.max(tw / 2 + 2, Math.min(width - tw / 2 - 2, px));
                py = Math.max(sz * 0.8, Math.min(plotBottom - sz * 0.8, py));
              }
              return [px, py];
            };
            [tx, ty] = clampPt(midX + sign * nx * basePerp, midY + sign * ny * basePerp);
            if (drawn && drawn.length) {
              const steps = [basePerp, basePerp + sz + 2.5, -basePerp, -(basePerp + sz + 2.5)];
              let clear = false;
              for (let sIdx = 0; sIdx < steps.length; sIdx++) {
                const [cx, cy] = clampPt(midX + sign * nx * steps[sIdx], midY + sign * ny * steps[sIdx]);
                if (!drawn.some(p => Math.hypot(cx - p.x, cy - p.y) < 18)) {
                  tx = cx; ty = cy; clear = true; break;
                }
              }
              if (!clear && segLen < 22) { ctx.restore(); return; }
            }
          }
          if (drawn) drawn.push({ x: tx, y: ty, w: tw, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 });
        }
        ctx.save();
        ctx.translate(tx,ty);
        if(angle)ctx.rotate(angle);
        ctx.setLineDash([]);ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillStyle=style.color;ctx.fillText(d.text,0,0);
        ctx.restore();
        ctx.restore();return;
      }
      if(d.text&&!d._editingInline&&(d.textStyle?.vertical==='middle'||d.textStyle?.vertical==='inside')){
        const st=d.textStyle,clipped=clipSegment(a,b,width,plotBottom);
        const seg=clipped||{a,b};
        let la=seg.a,lb=seg.b;
        if(Math.abs(lb.x-la.x)<1e-3&&lb.y>la.y){const tmp=la;la=lb;lb=tmp;}
        const sLen=Math.hypot(lb.x-la.x,lb.y-la.y);
        const horiz=st.horizontal==='left'||st.horizontal==='center'?st.horizontal:'right';
        const inset=sLen>EDGE_INSET*2?(horiz==='left'?EDGE_INSET:horiz==='right'?-EDGE_INSET:0):0;
        const maxW=textSpanOf(d.text,st,12);
        const gapCenter=horiz==='left'?(inset+maxW*0.5):horiz==='right'?(sLen+inset-maxW*0.5):(sLen*0.5);
        gappedSegLine(la.x,la.y,lb.x,lb.y,gapCenter,maxW*0.5+INLINE_GAP);
      }else{
        line(a.x,a.y,b.x,b.y);
      }
      if((d.arrowLeft||d.arrowRight)&&Math.hypot(b.x-a.x,b.y-a.y)>=6){
        const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len,sz=6,hw=3.2;
        ctx.save();ctx.setLineDash([]);ctx.fillStyle=rgba(effBorderColor,d.strokeOpacity);
        if(d.arrowRight){ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x-ux*sz-uy*hw,b.y-uy*sz+ux*hw);ctx.lineTo(b.x-ux*sz+uy*hw,b.y-uy*sz-ux*hw);ctx.closePath();ctx.fill();}
        if(d.arrowLeft){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+ux*sz-uy*hw,a.y+uy*sz+ux*hw);ctx.lineTo(a.x+ux*sz+uy*hw,a.y+uy*sz-ux*hw);ctx.closePath();ctx.fill();}
        ctx.restore();
      }
      const items=[],change=d.p2.price-d.p1.price;
      const lnTick=typeof TerminalAssets!=='undefined'?TerminalAssets.tickSize(chart.symbol,chart.metadata):chart.metadata?.tickSize;
      const lnDec=Number.isFinite(lnTick)&&lnTick>0?(lnTick>=1?0:(lnTick.toFixed(7).replace(/0+$/,'').split('.')[1]||'').length):2;
      if(d.stats.price)items.push(fmtComma(change,lnDec));
      if(d.stats.percent)items.push(d.p1.price?(change/d.p1.price*100).toFixed(2)+'%':'—');
      if(d.stats.bars)items.push(Math.abs(Math.round(logicalIndex(chart,d.p2.time)-logicalIndex(chart,d.p1.time)))+' bars');
      if(d.stats.time)items.push(Math.abs(Math.round((d.p2.time-d.p1.time)/60))+' min');
      if(items.length){
        const sdx=b.x-a.x,sdy=b.y-a.y,sLen=Math.hypot(sdx,sdy);
        const sAngle=sLen>1e-6?(Math.abs(sdx)<1e-3&&sdy>0?-Math.PI/2:Math.atan2(sdy,sdx)):0;
        ctx.save();ctx.translate((g.a.x+g.b.x)/2,(g.a.y+g.b.y)/2);if(sAngle)ctx.rotate(sAngle);
        ctx.setLineDash([]);ctx.font=`${d.textStyle.size}px ${DEFAULT_FONT}`;ctx.fillStyle=effTextColor;ctx.textAlign='center';ctx.fillText(items.join(' · '),0,-9);ctx.restore();
      }
      if(d.stats.middle){ctx.beginPath();ctx.arc((g.a.x+g.b.x)/2,(g.a.y+g.b.y)/2,3,0,Math.PI*2);ctx.stroke();}

    } else if(d.type === 'volume_profile') {
      const prof=g._profile||(typeof VolumeProfile!=='undefined'?VolumeProfile.compute(chart,d):null);
      const boxW=Math.max(2,right-left),boxH=Math.max(2,bottom-top);
      if(!prof){
        if(drawFg){ctx.strokeStyle=rgba('#787b86',55);ctx.lineWidth=1;ctx.setLineDash([4,3]);ctx.strokeRect(left,top,boxW,boxH);}
        ctx.restore();return;
      }
      const fmtVol=v=>{const a=Math.abs(v);return a>=1e6?(v/1e6).toFixed(1)+'M':a>=1e3?(v/1e3).toFixed(1)+'K':String(Math.round(v));};
      const volCol=d.vpVolColor||'#4f7cff', outCol=d.vpOutVolColor||'#434b5c';
      const upCol=d.vpUpColor||'#00c896', dnCol=d.vpDownColor||'#ff4976';
      const rawPocCol=d.vpPocColor||'#ffbe0b';
      const pocCol=(!resolved.isDarkBg&&/^#(?:ffbe0b|facc15|f59e0b|fde047|ffeb3b)$/i.test(String(rawPocCol).trim()))?'#b45309':rawPocCol;
      const vahCol=d.vpVahColor||'#8b95a5', valCol=d.vpValColor||'#8b95a5';
      const isGrad=(d.vpColorMethod||'gradient')==='gradient';
      const mode=d.vpVolumeMode==='up_down'?'bid_ask':(d.vpVolumeMode||'total');
      if(drawBg){
        if((d.vpBoxBgOpacity??0)>0){ctx.fillStyle=rgba(volCol,d.vpBoxBgOpacity);ctx.fillRect(left,top,boxW,boxH);}
        if(d.vpShowVa!==false&&d.vpShowVaFill!==false&&(d.vpVaFillOpacity??8)>0){
          const yVah=point(chart,{time:d.p1.time,price:prof.vahPrice}).y, yVal=point(chart,{time:d.p1.time,price:prof.valPrice}).y;
          if(Number.isFinite(yVah)&&Number.isFinite(yVal)){
            ctx.fillStyle=rgba(volCol,d.vpVaFillOpacity??8);
            ctx.fillRect(left,Math.min(yVah,yVal),boxW,Math.abs(yVal-yVah));
          }
        }
        if(d.vpShowHistogram!==false){
          const maxHistW=Math.max(4,boxW*(Math.max(5,Math.min(100,Number(d.vpWidthPct)||35))/100));
          const fromRight=d.vpPlacement==='right';
          const denom=mode==='delta'?(prof.maxAbsDelta||1):mode==='delta_pct'?100:(prof.maxRowVol||1);
          for(let ri=0;ri<prof.rows.length;ri++){
            const r=prof.rows[ri];
            if(r.totalVol<=0)continue;
            const y1=point(chart,{time:d.p1.time,price:r.high}).y,y2=point(chart,{time:d.p1.time,price:r.low}).y;
            if(!Number.isFinite(y1)||!Number.isFinite(y2))continue;
            const ry=Math.min(y1,y2),rh=Math.max(1,Math.abs(y2-y1)-0.5);
            const baseOp=r.inVa?(d.vpInsideOpacity??82):(d.vpOutsideOpacity??36);
            const weight=isGrad?(0.35+0.65*(r.totalVol/(prof.maxRowVol||1))):1;
            const op=Math.max(12,Math.min(100,Math.round(baseOp*weight)));
            if(mode==='bid_ask'){
              const uw=(r.upVol/denom)*maxHistW, dw=(r.downVol/denom)*maxHistW;
              if(fromRight){
                if(uw>0.3){ctx.fillStyle=rgba(upCol,op);ctx.fillRect(right-uw,ry,uw,rh);}
                if(dw>0.3){ctx.fillStyle=rgba(dnCol,op);ctx.fillRect(right-uw-dw,ry,dw,rh);}
              }else{
                if(dw>0.3){ctx.fillStyle=rgba(dnCol,op);ctx.fillRect(left,ry,dw,rh);}
                if(uw>0.3){ctx.fillStyle=rgba(upCol,op);ctx.fillRect(left+dw,ry,uw,rh);}
              }
            }else if(mode==='delta_total'){
              const tw=(r.totalVol/(prof.maxRowVol||1))*maxHistW;
              const dw=(Math.abs(r.delta)/(prof.maxRowVol||1))*maxHistW;
              const baseCol=r.inVa?volCol:outCol;
              const dCol=r.delta>=0?upCol:dnCol;
              if(tw>0.3){ctx.fillStyle=rgba(baseCol,Math.max(14,Math.round(op*0.48)));ctx.fillRect(fromRight?right-tw:left,ry,tw,rh);}
              if(dw>0.3){ctx.fillStyle=rgba(dCol,Math.min(95,op+10));ctx.fillRect(fromRight?right-dw:left,ry,dw,rh);}
            }else if(mode==='delta'||mode==='delta_pct'){
              const val=mode==='delta_pct'?Math.abs(r.deltaPct):Math.abs(r.delta);
              const w=(val/denom)*maxHistW;
              if(w>0.3){
                ctx.fillStyle=rgba(r.delta>=0?upCol:dnCol,op);
                ctx.fillRect(fromRight?right-w:left,ry,w,rh);
              }
            }else{
              const w=(r.totalVol/denom)*maxHistW;
              if(w>0.3){
                ctx.fillStyle=rgba(r.inVa?volCol:outCol,op);
                ctx.fillRect(fromRight?right-w:left,ry,w,rh);
              }
            }
            if(ri===prof.pocIdx&&d.vpShowPoc!==false){
              const pw=(r.totalVol/(prof.maxRowVol||1))*maxHistW;
              ctx.strokeStyle=rgba(pocCol,95);ctx.lineWidth=1;ctx.setLineDash([]);
              ctx.strokeRect(fromRight?right-pw:left,ry,Math.max(2,pw),rh);
            }
            if(d.vpShowNodes&&(r.isHvn||r.isLvn)){
              ctx.fillStyle=rgba(r.isHvn?'#38bdf8':'#a855f7',90);
              ctx.fillRect(fromRight?right+1:left-3,ry,2,rh);
            }
            if(d.vpShowValues&&rh>=10){
              const txt=mode==='delta_pct'?`${r.deltaPct>=0?'+':''}${Math.round(r.deltaPct)}%`:(mode==='delta'||mode==='delta_total'?`${r.delta>=0?'+':''}${fmtVol(r.delta)}`:fmtVol(r.totalVol));
              ctx.font=`9px ${DEFAULT_FONT}`;ctx.fillStyle=rgba(resolved.isDarkBg?'#e2e8f0':'#0f172a',88);
              ctx.textAlign=fromRight?'right':'left';ctx.textBaseline='middle';
              ctx.fillText(txt,fromRight?right-3:left+3,ry+rh/2);
            }
          }
        }
      }
      if(drawFg){
        ctx.strokeStyle=rgba('#94a3b8',65);ctx.lineWidth=crispW(1);ctx.setLineDash([2,3]);
        line(left,top,left,bottom);line(right,top,right,bottom);
        const tick=chart.metadata?.tickSize,prec=Number.isFinite(tick)&&tick>0?Math.max(0,(String(tick).split('.')[1]||'').length):2;
        const drawLvl=(price,col,op,w,dashStyle,xEnd,lbl)=>{
          const py=point(chart,{time:d.p1.time,price}).y;
          if(!Number.isFinite(py)||py<-10||py>plotBottom+10)return;
          ctx.strokeStyle=rgba(col,op??92);ctx.lineWidth=crispW(w);ctx.setLineDash(dash(dashStyle));
          line(left,py,xEnd,py);
          if(d.vpShowLabels!==false&&xEnd>left+28){
            const text=`${lbl} ${fmtComma(price,prec)}`;
            ctx.font=`600 10px ${DEFAULT_FONT}`;
            const tw=measure(ctx,text).width+8;
            const lx=Math.min(xEnd,width)-tw-2;
            ctx.fillStyle=resolved.isDarkBg?rgba('#0f172a',82):rgba('#f8fafc',92);
            ctx.fillRect(lx,py-13,tw,12);
            if(!resolved.isDarkBg){ctx.strokeStyle=rgba(col,45);ctx.lineWidth=crispW(1);ctx.setLineDash([]);ctx.strokeRect(lx+0.5,py-12.5,tw-1,11);}
            ctx.fillStyle=rgba(col,Math.max(35,op??98));ctx.textAlign='left';ctx.textBaseline='bottom';
            ctx.fillText(text,lx+4,py-2);
          }
        };
        if(d.vpShowDevPoc&&Array.isArray(prof.devPoc)&&prof.devPoc.length>1){
          ctx.strokeStyle=rgba(pocCol,Math.min(100,Math.round((d.vpPocOpacity??95)*0.78)));ctx.lineWidth=crispW(d.vpPocWidth||1);ctx.setLineDash([]);
          ctx.beginPath();
          let prevY=null;
          for(let i=0;i<prof.devPoc.length;i++){
            const p=point(chart,prof.devPoc[i]);
            if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
            if(prevY===null)ctx.moveTo(p.x,p.y);
            else{ctx.lineTo(p.x,prevY);ctx.lineTo(p.x,p.y);}
            prevY=p.y;
          }
          ctx.stroke();
        }
        if(d.vpShowVwap&&Array.isArray(prof.vwap)&&prof.vwap.length>1){
          const rawVwapCol=d.vpVwapColor||'#f59e0b';
          const vwapCol=(!resolved.isDarkBg&&/^#(?:f59e0b|ffbe0b|facc15|fde047|ffeb3b)$/i.test(String(rawVwapCol).trim()))?'#b45309':rawVwapCol;
          ctx.strokeStyle=rgba(vwapCol,d.vpVwapOpacity??90);ctx.lineWidth=crispW(d.vpVwapWidth||1);ctx.setLineDash(dash(d.vpVwapStyle||'solid'));
          ctx.beginPath();
          let started=false;
          for(let i=0;i<prof.vwap.length;i++){
            const p=point(chart,prof.vwap[i]);
            if(!Number.isFinite(p.x)||!Number.isFinite(p.y))continue;
            if(!started){ctx.moveTo(p.x,p.y);started=true;}else ctx.lineTo(p.x,p.y);
          }
          ctx.stroke();
        }
        if(d.vpShowVa!==false){
          const vaEnd=(d.vpExtendRight||d.vpExtendVaRight)?width:right;
          drawLvl(prof.vahPrice,vahCol,d.vpVahOpacity??92,d.vpVahWidth||1,d.vpVahStyle||'dashed',vaEnd,'VAH');
          drawLvl(prof.valPrice,valCol,d.vpValOpacity??92,d.vpValWidth||1,d.vpValStyle||'dashed',vaEnd,'VAL');
        }
        if(d.vpShowDeltaPoc){
          const dpEnd=d.vpExtendRight?width:right;
          const rawDpCol=d.vpDeltaPocColor||'#00d2ff';
          const dpCol=(!resolved.isDarkBg&&/^#(?:00d2ff|22d3ee|38bdf8|67e8f9)$/i.test(String(rawDpCol).trim()))?'#0369a1':rawDpCol;
          drawLvl(prof.deltaPocPrice,dpCol,d.vpDeltaPocOpacity??92,d.vpDeltaPocWidth||1,d.vpDeltaPocStyle||'dotted',dpEnd,'dPOC');
        }
        if(d.vpShowPoc!==false){
          let pocEnd=(d.vpExtendRight||d.vpExtendPocRight)?width:right;
          if(d.vpNakedPoc){
            if(prof.nakedPocEndTime!=null){
              const tx=point(chart,{time:prof.nakedPocEndTime,price:prof.pocPrice}).x;
              pocEnd=Number.isFinite(tx)?Math.max(right,Math.min(width,tx)):width;
            }else pocEnd=width;
          }
          drawLvl(prof.pocPrice,pocCol,d.vpPocOpacity??95,d.vpPocWidth||1,d.vpPocStyle||'solid',pocEnd,d.vpNakedPoc&&prof.nakedPocEndTime==null?'nPOC':'POC');
        }
        if(d.vpShowLabels!==false&&boxW>=70){
          const dSign=prof.totalDelta>=0?'+':'';
          const sumTxt=`Vol ${fmtVol(prof.totalVolume)}  Δ ${dSign}${fmtVol(prof.totalDelta)}`;
          ctx.font=`600 10px ${DEFAULT_FONT}`;
          ctx.textAlign='left';ctx.textBaseline='top';
          ctx.fillStyle=rgba(prof.totalDelta>=0?upCol:dnCol,92);
          ctx.fillText(sumTxt,left+4,Math.min(plotBottom-14,bottom+3));
        }
      }
    } else if(d.type === 'ray') {
      if(!drawFg){ctx.restore();return;}
      const seg=clipRay(g.a,g.b,width,plotBottom);
      if(!seg){ctx.restore();return;}
      if(d.text&&!d._editingInline&&(d.textStyle?.vertical==='middle'||d.textStyle?.vertical==='inside')){
        const st=d.textStyle;
        let la=seg.a,lb=seg.b;
        if(Math.abs(lb.x-la.x)<1e-3&&lb.y>la.y){const tmp=la;la=lb;lb=tmp;}
        const sLen=Math.hypot(lb.x-la.x,lb.y-la.y);
        const horiz=st.horizontal==='left'||st.horizontal==='center'?st.horizontal:'right';
        const inset=sLen>EDGE_INSET*2?(horiz==='left'?EDGE_INSET:horiz==='right'?-EDGE_INSET:0):0;
        const maxW=textSpanOf(d.text,st,12);
        const gapCenter=horiz==='left'?(inset+maxW*0.5):horiz==='right'?(sLen+inset-maxW*0.5):(sLen*0.5);
        gappedSegLine(la.x,la.y,lb.x,lb.y,gapCenter,maxW*0.5+INLINE_GAP);
      }else{
        line(seg.a.x,seg.a.y,seg.b.x,seg.b.y);
      }
      const items=[],change=d.p2.price-d.p1.price;
      const lnTick=typeof TerminalAssets!=='undefined'?TerminalAssets.tickSize(chart.symbol,chart.metadata):chart.metadata?.tickSize;
      const lnDec=Number.isFinite(lnTick)&&lnTick>0?(lnTick>=1?0:(lnTick.toFixed(7).replace(/0+$/,'').split('.')[1]||'').length):2;
      if(d.stats.price)items.push(fmtComma(change,lnDec));
      if(d.stats.percent)items.push(d.p1.price?(change/d.p1.price*100).toFixed(2)+'%':'—');
      if(d.stats.bars)items.push(Math.abs(Math.round(logicalIndex(chart,d.p2.time)-logicalIndex(chart,d.p1.time)))+' bars');
      if(d.stats.time)items.push(Math.abs(Math.round((d.p2.time-d.p1.time)/60))+' min');
      if(items.length){
        const sdx=seg.b.x-seg.a.x,sdy=seg.b.y-seg.a.y,sLen=Math.hypot(sdx,sdy);
        const sAngle=sLen>1e-6?(Math.abs(sdx)<1e-3&&sdy>0?-Math.PI/2:Math.atan2(sdy,sdx)):0;
        ctx.save();ctx.translate((g.a.x+g.b.x)/2,(g.a.y+g.b.y)/2);if(sAngle)ctx.rotate(sAngle);
        ctx.setLineDash([]);ctx.font=`${d.textStyle.size}px ${DEFAULT_FONT}`;ctx.fillStyle=effTextColor;ctx.textAlign='center';ctx.fillText(items.join(' · '),0,-9);ctx.restore();
      }
      if(d.stats.middle){ctx.beginPath();ctx.arc((g.a.x+g.b.x)/2,(g.a.y+g.b.y)/2,3,0,Math.PI*2);ctx.stroke();}
    } else if(d.type === 'hline') {
      if(drawFg){
        if(d.text&&!d._editingInline&&(d.textStyle?.vertical==='middle'||d.textStyle?.vertical==='inside')){
          const st=d.textStyle,hx=st.horizontal==='left'?EDGE_INSET:st.horizontal==='center'?width/2:width-EDGE_INSET;
          const {gapL,gapR}=inlineHRange(st.horizontal,hx,textSpanOf(d.text,st,12),INLINE_GAP);
          gappedHLine(0,width,g.a.y,gapL,gapR);
        }else line(0,g.a.y,width,g.a.y);
      }
    }
    else if(d.type === 'hray') {
      if(drawFg && g.a.x <= width + 2){
        if(d.text&&!d._editingInline&&(d.textStyle?.vertical==='middle'||d.textStyle?.vertical==='inside')){
          const st=d.textStyle,visL=Math.max(0,g.a.x),hx=st.horizontal==='left'?visL+EDGE_INSET:st.horizontal==='center'?(visL+width)/2:width-EDGE_INSET;
          const {gapL,gapR}=inlineHRange(st.horizontal,hx,textSpanOf(d.text,st,12),INLINE_GAP);
          gappedHLine(g.a.x,width,g.a.y,gapL,gapR);
        }else line(g.a.x,g.a.y,width,g.a.y);
      }
    }
    else if(d.type === 'box') {
      const boxW=right-left;
      if(drawBg&&d.fillEnabled){ctx.fillStyle=rgba(effFillColor,effFillOpacity);ctx.fillRect(left,top,boxW,bottom-top);}
      if(drawFg&&d.borderEnabled!==false&&d.strokeOpacity>0&&d.width>0&&effBorderColor!=='transparent'&&(!d._qtQsCell||boxW>=3)){
        if(isRealCanvas){const sx=snap(left,ctx.lineWidth),sy=snap(top,ctx.lineWidth),sr=snap(right,ctx.lineWidth),sb=snap(bottom,ctx.lineWidth);ctx.strokeRect(sx,sy,sr-sx,sb-sy);}
        else ctx.strokeRect(left,top,boxW,bottom-top);
      }
      if(drawFg&&d.middleLine.enabled){
        const midOp=d.middleLine.opacity??50;
        ctx.strokeStyle=rgba(d.middleLine.color,midOp);ctx.lineWidth=crispW(d.middleLine.width);ctx.setLineDash(dash(d.middleLine.style));
        const midY=(top+bottom)/2;
        if(d.text&&!d._editingInline&&(d.textStyle?.vertical==='inside'||d.textStyle?.vertical==='middle')){
          const st=d.textStyle,visL=d._qtQsCell?Math.max(0,left):left,visR=d._qtQsCell?Math.min(width||right,right):right,padEdge=d._qtQsCell?6:EDGE_INSET;
          const bx=st.horizontal==='left'?visL+padEdge:st.horizontal==='center'?(visL+visR)/2:visR-padEdge;
          const {gapL,gapR}=inlineHRange(st.horizontal,bx,textSpanOf(d.text,st,12),INLINE_GAP);
          gappedHLine(left,right,midY,gapL,gapR);
        }else line(left,midY,right,midY);
      }
    } else if(d.type === 'fib') {
      const mapFibCol=c=>{
        const raw=c||effBorderColor||'#787b86';
        return (resolved.isDarkBg&&String(raw).trim().toLowerCase()==='#787b86')?'#d1d4dc':raw;
      };
      const levels=(d.fibLevels||cloneFibLevels()).filter(l=>l&&l.visible!==false&&Number.isFinite(Number(l.coeff))).map(l=>({coeff:Number(l.coeff),color:mapFibCol(l.color),opacity:Number(l.opacity??100)})).sort((a,b)=>a.coeff-b.coeff);
      const basePrice=d.reverse?d.p1.price:d.p2.price,endPrice=d.reverse?d.p2.price:d.p1.price;
      const baseY=d.reverse?g.a.y:g.b.y,endY=d.reverse?g.b.y:g.a.y;
      const pts=levels.map(l=>({ ...l, y:baseY+(endY-baseY)*l.coeff, price:basePrice+(endPrice-basePrice)*l.coeff }));
      if(drawBg&&d.fillEnabled&&pts.length>1){
        const fibFillOp=(resolved.isDarkBg&&(d.fillOpacity??20)===20)?24:(d.fillOpacity??20);
        for(let i=1;i<pts.length;i++){
          const prev=pts[i-1],cur=pts[i];
          ctx.fillStyle=rgba(cur.color,fibFillOp);
          ctx.fillRect(left,Math.min(prev.y,cur.y),right-left,Math.abs(cur.y-prev.y));
        }
      }
      if(!drawFg){ctx.restore();return;}
      if(d.fibTrendline?.visible!==false){
        const tl=d.fibTrendline||{};
        const rawTlCol=tl.color||'#787b86';
        const tlCol=(resolved.isDarkBg&&String(rawTlCol).trim().toLowerCase()==='#787b86')?'#94a3b8':rawTlCol;
        ctx.save();
        ctx.strokeStyle=rgba(tlCol,tl.opacity??100);
        ctx.lineWidth=crispW(tl.width||1);
        ctx.setLineDash(dash(tl.style||'dashed'));
        line(g.a.x,g.a.y,g.b.x,g.b.y);
        ctx.restore();
      }
      const tick=typeof TerminalAssets!=='undefined'?TerminalAssets.tickSize(chart.symbol,chart.metadata):chart.metadata?.tickSize;
      const prec=Number.isFinite(tick)&&tick>0?(tick>=1?0:(tick.toFixed(7).replace(/0+$/,'').split('.')[1]||'').length):2;
      const fSize=d.labelFontSize||12;
      const hAlign=d.horzLabelsAlign||'left',vAlign=d.vertLabelsAlign||'middle';
      const extLeft=d.extend==='left'||d.extend==='both',extRight=d.extend==='right'||d.extend==='both';
      ctx.font=`${resolved.isDarkBg?'600 ':''}${fSize}px ${DEFAULT_FONT}`;
      ctx.textBaseline=vAlign==='top'?'bottom':vAlign==='bottom'?'top':'middle';
      let labelX;
      if(hAlign==='right'){
        if(extRight){ctx.textAlign='right';labelX=right-EDGE_INSET;}
        else{ctx.textAlign='left';labelX=right+8;}
      }else if(hAlign==='center'){
        ctx.textAlign='center';labelX=(left+right)/2;
      }else{
        if(extLeft){ctx.textAlign='left';labelX=left+EDGE_INSET;}
        else{ctx.textAlign='right';labelX=left-8;}
      }
      const labelOffY=vAlign==='top'?-3:vAlign==='bottom'?3:0;
      ctx.lineWidth=crispW(d.width||1);
      ctx.setLineDash(dash(d.lineStyle||'solid'));
      for(const lv of pts){
        const parts=[];
        if(d.showCoeffs!==false)parts.push(d.coeffsAsPercents?`${Number((lv.coeff*100).toFixed(2))}%`:String(lv.coeff));
        if(d.showPrices!==false){
          parts.push(`(${fmtComma(lv.price,prec)})`);
        }
        const lblText=parts.join(' ');
        const lvOp=Math.max(0,Math.min(100,Math.round(((d.strokeOpacity??100)*(lv.opacity??100))/100)));
        ctx.strokeStyle=rgba(lv.color,lvOp);
        const met=lblText&&ctx.measureText?measure(ctx,lblText):null;
        if(lblText&&vAlign==='middle'){
          const tw=met?met.width:lblText.length*fSize*0.6;
          const {gapL,gapR}=inlineHRange(ctx.textAlign,labelX,tw,INLINE_GAP);
          gappedHLine(left,right,lv.y,gapL,gapR);
        }else{
          line(left,lv.y,right,lv.y);
        }
        if(lblText){
          const drawY=vAlign==='middle'?lv.y+midOffsetY(lblText):lv.y+labelOffY;
          if(resolved.isDarkBg&&ctx.strokeText){
            ctx.save();ctx.lineJoin='round';ctx.lineWidth=2.5;ctx.strokeStyle=haloCol;ctx.strokeText(lblText,labelX,drawY);ctx.restore();
          }
          ctx.fillStyle=rgba(lv.color,lvOp);
          ctx.fillText(lblText,labelX,drawY);
        }
      }
    } else if(d.type === 'position'&&g.c) {
      const boxLeft=g.a.x,span=Math.max(30,g.b.x-g.a.x),entry=g.a.y,target=g.b.y,stop=g.c.y;
      const isLong=d.side==='short'?false:(d.side==='long'?true:d.p2.price>=d.p1.price);
      const reward=Math.abs(d.p2.price-d.p1.price),risk=Math.abs(d.p1.price-d.p3.price),rr=risk?reward/risk:0;
      const tick=chart.metadata?.tickSize||0.25,pv=chart.metadata?.pointValue||1;
      const rewardTicks=Math.round(reward/tick),riskTicks=Math.round(risk/tick);
      const rewardPct=d.p1.price?(reward/d.p1.price*100):0,riskPct=d.p1.price?(risk/d.p1.price*100):0;
      const riskAmt=d.riskDisplayMode==='percents'?((d.accountSize||25000)*(d.risk||1)/100):(d.risk??100);
      const rewardAmt=riskAmt*rr,qty=risk>0?(riskAmt/(risk*pv)):0;
      const lastClose=chart.bars?.at(-1)?.close;
      const openPnl=Number.isFinite(lastClose)&&risk>0?((isLong?lastClose-d.p1.price:d.p1.price-lastClose)/risk)*riskAmt:0;
      const rewardTop=Math.min(entry,target),rewardBottom=Math.max(entry,target),riskTop=Math.min(entry,stop),riskBottom=Math.max(entry,stop);
      const effProfitOp=(resolved.isDarkBg&&d.profitOpacity===22)?32:d.profitOpacity;
      const effStopOp=(resolved.isDarkBg&&d.stopOpacity===22)?32:d.stopOpacity;
      const effPosStrokeOp=d.strokeOpacity??90;
      const effPosEntryCol=(resolved.isDarkBg&&String(effBorderColor||'').trim().toLowerCase()==='#dce1e8')?'#e2e8f0':effBorderColor;
      if(drawBg){
        ctx.fillStyle=rgba(d.profitColor,effProfitOp);ctx.fillRect(boxLeft,rewardTop,span,Math.max(1,rewardBottom-rewardTop));
        ctx.fillStyle=rgba(d.stopColor,effStopOp);ctx.fillRect(boxLeft,riskTop,span,Math.max(1,riskBottom-riskTop));
      }
      const bars=chart.bars||[];
      let exitBar=null,exitPrice=null;
      for(let i=0;i<bars.length;i++){
        const b=bars[i];
        const barEnd=bars[i+1]?.time??(b.time+(chart.tfSeconds||60));
        if(barEnd<=d.p1.time)continue;
        if(b.time>d.p2.time)break;
        exitBar=b;exitPrice=b.close;
        if(isLong){
          if(b.low<=d.p3.price){exitPrice=d.p3.price;break;}
          if(b.high>=d.p2.price){exitPrice=d.p2.price;break;}
        }else{
          if(b.high>=d.p3.price){exitPrice=d.p3.price;break;}
          if(b.low<=d.p2.price){exitPrice=d.p2.price;break;}
        }
      }
      if(exitBar&&Number.isFinite(exitPrice)){
        const exitPt=point(chart,{time:exitBar.time,price:exitPrice});
        if(Number.isFinite(exitPt.x)&&Number.isFinite(exitPt.y)){
          const exX=Math.max(boxLeft,Math.min(boxLeft+span,exitPt.x));
          const inProfit=isLong?exitPrice>=d.p1.price:exitPrice<=d.p1.price;
          const exTop=Math.min(entry,exitPt.y),exH=Math.max(1,Math.abs(exitPt.y-entry));
          if(drawBg){
            ctx.fillStyle=rgba(inProfit?d.profitColor:d.stopColor,Math.min(45,(inProfit?effProfitOp:effStopOp)*0.95));
            ctx.fillRect(boxLeft,exTop,Math.max(1,exX-boxLeft),exH);
          }
          if(drawFg){
            ctx.save();
            ctx.strokeStyle='rgba(120, 123, 134, 0.78)';
            ctx.lineWidth=1.5;
            ctx.setLineDash([5,4]);
            line(boxLeft,entry,exX,exitPt.y);
            ctx.setLineDash([]);
            const dx=exX-boxLeft,dy=exitPt.y-entry,len=Math.hypot(dx,dy);
            if(len>10){
              const ux=dx/len,uy=dy/len,sz=7;
              ctx.beginPath();
              ctx.moveTo(exX-(ux*sz-uy*4.5),exitPt.y-(uy*sz+ux*4.5));
              ctx.lineTo(exX,exitPt.y);
              ctx.lineTo(exX-(ux*sz+uy*4.5),exitPt.y-(uy*sz-ux*4.5));
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }
      if(!drawFg){ctx.restore();return;}
      ctx.setLineDash([]);
      ctx.lineWidth=crispW(1);
      ctx.strokeStyle=rgba(d.profitColor,95);line(boxLeft,target,boxLeft+span,target);
      ctx.strokeStyle=rgba(d.stopColor,95);line(boxLeft,stop,boxLeft+span,stop);
      ctx.setLineDash(dash(d.lineStyle).length?dash(d.lineStyle):[4,4]);ctx.strokeStyle=rgba(effPosEntryCol,effPosStrokeOp);ctx.lineWidth=crispW(d.width);line(boxLeft,entry,boxLeft+span,entry);ctx.setLineDash([]);
      const isSelected=typeof window!=='undefined'&&window.drawingMgr?.editor?.drawing?.id===d.id;
      if(d.alwaysShowStats===true||isSelected||d.isTemp){
        const posSize=d.textStyle?.size||11,posTextCol=d.textStyle?.color||'#ffffff';
        const pill=(text,x,y,fill,bordered=false)=>{
          const lines=Array.isArray(text)?text:[text];
          ctx.font=`500 ${posSize}px ${DEFAULT_FONT}`;
          const maxW=lines.reduce((m,l)=>Math.max(m,ctx.measureText?measure(ctx,l).width:l.length*6),0);
          const lh=posSize+3,w=maxW+16,h=lines.length*lh+8;
          ctx.fillStyle=fill;
          ctx.beginPath();
          if(ctx.roundRect)ctx.roundRect(x-w/2,y-h/2,w,h,5);
          else ctx.rect(x-w/2,y-h/2,w,h);
          ctx.fill();
          if(bordered){ctx.strokeStyle='rgba(255,255,255,0.88)';ctx.lineWidth=1;ctx.stroke();}
          ctx.fillStyle=posTextCol;ctx.textAlign='center';ctx.textBaseline='middle';
          const startY=y-(lines.length-1)*lh/2;
          lines.forEach((l,i)=>ctx.fillText(l,x,startY+i*lh));
        };
        const posTick=typeof TerminalAssets!=='undefined'?TerminalAssets.tickSize(chart.symbol,chart.metadata):chart.metadata?.tickSize;
        const posDec=Number.isFinite(posTick)&&posTick>0?(posTick>=1?0:(posTick.toFixed(7).replace(/0+$/,'').split('.')[1]||'').length):2;
        const tpColor=hex(d.profitColor)||'#089981',slColor=hex(d.stopColor)||'#f23645',midColor=openPnl>=0?tpColor:slColor;
        const tpText=d.compact?`T: ${fmtComma(reward,posDec)} (${rewardPct.toFixed(2)}%) · ${rewardTicks}`:`Target: ${fmtComma(reward,posDec)} (${rewardPct.toFixed(2)}%) ${rewardTicks}, Amount: ${fmtComma((d.accountSize||25000)+rewardAmt,2)}`;
        const slText=d.compact?`S: ${fmtComma(risk,posDec)} (${riskPct.toFixed(2)}%) · ${riskTicks}`:`Stop: ${fmtComma(risk,posDec)} (${riskPct.toFixed(2)}%) ${riskTicks}, Amount: ${fmtComma((d.accountSize||25000)-riskAmt,2)}`;
        const midLines=d.compact?[`R/R: ${rr.toFixed(2)} · Qty: ${qty.toFixed(2)}`]:[`Open PnL: ${fmtComma(openPnl,2)}, Qty: ${qty.toFixed(3)}`,`Risk/reward ratio: ${rr.toFixed(2)}`];
        pill(tpText,boxLeft+span/2,isLong?rewardTop-16:rewardBottom+16,tpColor);
        pill(midLines,boxLeft+span/2,isLong?entry-24:entry+24,midColor,true);
        pill(slText,boxLeft+span/2,isLong?riskBottom+16:riskTop-16,slColor);
      }
      if(d.showPriceLabels!==false&&isSelected){
        const posTick2=typeof TerminalAssets!=='undefined'?TerminalAssets.tickSize(chart.symbol,chart.metadata):chart.metadata?.tickSize;
        const posDec2=Number.isFinite(posTick2)&&posTick2>0?(posTick2>=1?0:(posTick2.toFixed(7).replace(/0+$/,'').split('.')[1]||'').length):2;
        const pxTag=(val,y,fill)=>{const txt=fmtComma(val,posDec2);ctx.font="500 10px 'JetBrains Mono', monospace";const w=measure(ctx,txt).width+8;ctx.fillStyle=fill;ctx.fillRect(boxLeft+span+2,y-8,w,16);ctx.fillStyle='#fff';ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.fillText(txt,boxLeft+span+6,y+3.5);};
        pxTag(d.p2.price,target,hex(d.profitColor)||'#089981');
        pxTag(d.p1.price,entry,'#68717c');
        pxTag(d.p3.price,stop,hex(d.stopColor)||'#f23645');
      }
    } else if(d.type === 'measure') {
      const change = d.p2.price - d.p1.price;
      const isUp = change >= 0;
      const baseHex = isUp ? '#2962ff' : '#f23645';
      const fillCss = isUp ? 'rgba(41, 98, 255, 0.26)' : 'rgba(242, 54, 69, 0.26)';
      const boxW = right - left, boxH = bottom - top;
      if(drawBg){
        ctx.fillStyle = fillCss;
        ctx.fillRect(left, top, boxW, boxH);
      }
      if(!drawFg){ctx.restore();return;}

      ctx.strokeStyle = baseHex;
      ctx.fillStyle = baseHex;
      ctx.setLineDash([]);
      ctx.lineWidth = crispW(1);
      if (isRealCanvas) {
        const sx = snap(left, ctx.lineWidth), sy = snap(top, ctx.lineWidth), sr = snap(right, ctx.lineWidth), sb = snap(bottom, ctx.lineWidth);
        ctx.strokeRect(sx, sy, sr - sx, sb - sy);
      } else {
        ctx.strokeRect(left, top, boxW, boxH);
      }
      ctx.lineWidth = crispW(1);
      const arrowHead = (x, y, dx, dy) => {
        const len = Math.hypot(dx, dy);
        if (!len) return;
        const ux = dx / len, uy = dy / len, sz = 6, hw = 3.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - ux * sz - uy * hw, y - uy * sz + ux * hw);
        ctx.lineTo(x - ux * sz + uy * hw, y - uy * sz - ux * hw);
        ctx.closePath();
        ctx.fill();
      };
      const midX = (g.a.x + g.b.x) / 2, midY = (g.a.y + g.b.y) / 2;
      if (Math.abs(g.b.x - g.a.x) >= 6) {
        line(g.a.x, midY, g.b.x, midY);
        arrowHead(g.b.x, midY, g.b.x - g.a.x, 0);
      }
      if (Math.abs(g.b.y - g.a.y) >= 6) {
        line(midX, g.a.y, midX, g.b.y);
        arrowHead(midX, g.b.y, 0, g.b.y - g.a.y);
      }

      const tick = typeof TerminalAssets !== 'undefined' ? TerminalAssets.tickSize(chart.symbol, chart.metadata) : chart.metadata?.tickSize;
      const dec = Number.isFinite(tick) && tick > 0 ? (tick >= 1 ? 0 : (tick.toFixed(7).replace(/0+$/, '').split('.')[1] || '').length) : 2;
      const pct = d.p1.price ? (change / d.p1.price) * 100 : 0;
      const sign = change > 0 ? '+' : '';
      const ticksStr = Number.isFinite(tick) && tick > 0 ? ` ${Math.round(Math.abs(change) / tick)}` : '';
      const line1 = `${sign}${fmtComma(change, dec)} (${sign}${pct.toFixed(2)}%)${ticksStr}`;

      const i1 = DrawingModel.logicalIndex(chart, d.p1.time);
      const i2 = DrawingModel.logicalIndex(chart, d.p2.time);
      const barsCount = (i1 != null && i2 != null) ? Math.abs(Math.round(i2 - i1)) : 0;
      const dt = Math.abs((d.p2.time || 0) - (d.p1.time || 0));
      let durText = '0m';
      if (dt < 60) durText = `${Math.round(dt)}s`;
      else if (dt < 3600) durText = `${Math.round(dt / 60)}m`;
      else if (dt < 86400) {
        const h = Math.floor(dt / 3600), mins = Math.round((dt % 3600) / 60);
        durText = mins ? `${h}h ${mins}m` : `${h}h`;
      } else {
        const days = Math.floor(dt / 86400), h = Math.floor((dt % 86400) / 3600);
        durText = h ? `${days}d ${h}h` : `${days}d`;
      }
      const line2 = `${barsCount} ${barsCount === 1 ? 'bar' : 'bars'}, ${durText}`;

      ctx.font = `600 11px ${DEFAULT_FONT}`;
      const w1 = ctx.measureText ? measure(ctx,line1).width : line1.length * 6.2;
      const w2 = ctx.measureText ? measure(ctx,line2).width : line2.length * 6.2;
      const padX = 10, padY = 6, lineH = 15;
      const tipW = Math.ceil(Math.max(w1, w2) + padX * 2);
      const tipH = lineH * 2 + padY * 2 - 2;
      const tipX = Math.max(4, Math.min((width || 800) - tipW - 4, (left + right) / 2 - tipW / 2));
      let tipY = g.b.y <= g.a.y ? top - tipH - 8 : bottom + 8;
      if (tipY < 4) tipY = Math.min(plotBottom - tipH - 4, bottom + 8);
      if (tipY + tipH > plotBottom - 4) tipY = Math.max(4, top - tipH - 8);

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = baseHex;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(tipX, tipY, tipW, tipH, 4);
      else ctx.rect(tipX, tipY, tipW, tipH);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line1, tipX + tipW / 2, tipY + padY + lineH * 0.42);
      ctx.fillText(line2, tipX + tipW / 2, tipY + padY + lineH * 1.42);
    }
    if(drawFg && (d.text || d.type === 'text') && d.type !== 'vline' && !d._editingInline) {
      const style=d.textStyle;
      let effSize=style.size||(d.type==='text'?14:12);
      if(d._qtTrueOpenSpan){
        if(d._qtTier<=0)effSize=Math.min(effSize,9.5);
        else if(d._qtTier===1)effSize=Math.min(effSize,10);
      }
      let lh=effSize*1.25;
      const family=style.fontFamily==='monospace'?"'JetBrains Mono', monospace":DEFAULT_FONT;
      const setFont=sz=>{ctx.font=`${style.italic?'italic ':''}${style.bold?'bold ':''}${sz}px ${family}`;};
      ctx.setLineDash([]);setFont(effSize);
      let lines=(d.type==='text'&&style.wordWrap&&!style.pine)?wrapTextLines(ctx,d.text||'Text',style.wordWrapWidth||200):(d.text||(d.type==='text'?'Text':'')).split('\n');
      if(d.type==='text'&&style.pine){
        if(d._qtSwingHl&&!d.labelBg){
          const ts=chart.chart?.timeScale?.();
          const x0=ts?.logicalToCoordinate?.(0),x1=ts?.logicalToCoordinate?.(1);
          const bs=(Number.isFinite(x0)&&Number.isFinite(x1)&&Math.abs(x1-x0)>0)?Math.abs(x1-x0):(ts?.options?.()?.barSpacing||8);
          const r=Math.max(1.5,Math.min(3.8,bs*0.36));
          const gap=Math.max(2,Math.min(4,r*1.15));
          const place=style.placement||'above';
          const cx=g.a.x,cy=place==='above'?g.a.y-gap-r*0.85:place==='below'?g.a.y+gap+r*0.85:g.a.y;
          const gl=d.text||'▼';
          ctx.fillStyle=style.color;ctx.strokeStyle=style.color;ctx.lineWidth=Math.max(1.1,r*0.48);ctx.setLineDash([]);
          ctx.beginPath();
          if(gl==='▼'){
            ctx.moveTo(cx,cy+r*0.85);ctx.lineTo(cx-r,cy-r*0.85);ctx.lineTo(cx+r,cy-r*0.85);ctx.closePath();ctx.fill();
          }else if(gl==='▲'){
            ctx.moveTo(cx,cy-r*0.85);ctx.lineTo(cx-r,cy+r*0.85);ctx.lineTo(cx+r,cy+r*0.85);ctx.closePath();ctx.fill();
          }else if(gl==='●'){
            ctx.arc?.(cx,cy,r*0.82,0,Math.PI*2);ctx.fill();
          }else if(gl==='◆'){
            ctx.moveTo(cx,cy-r);ctx.lineTo(cx+r*0.88,cy);ctx.lineTo(cx,cy+r);ctx.lineTo(cx-r*0.88,cy);ctx.closePath();ctx.fill();
          }else if(gl==='■'){
            ctx.fillRect?.(cx-r*0.78,cy-r*0.78,r*1.56,r*1.56);
          }else if(gl==='+'){
            ctx.moveTo(cx-r,cy);ctx.lineTo(cx+r,cy);ctx.moveTo(cx,cy-r);ctx.lineTo(cx,cy+r);ctx.stroke();
          }else if(gl==='⨯'){
            const k=r*0.8;ctx.moveTo(cx-k,cy-k);ctx.lineTo(cx+k,cy+k);ctx.moveTo(cx+k,cy-k);ctx.lineTo(cx-k,cy+k);ctx.stroke();
          }else if(gl==='↓'||gl==='⬇'){
            ctx.moveTo(cx,cy-r);ctx.lineTo(cx,cy+r*0.9);ctx.moveTo(cx-r*0.8,cy+r*0.1);ctx.lineTo(cx,cy+r*0.95);ctx.lineTo(cx+r*0.8,cy+r*0.1);ctx.stroke();
          }else if(gl==='↑'||gl==='⬆'){
            ctx.moveTo(cx,cy+r);ctx.lineTo(cx,cy-r*0.9);ctx.moveTo(cx-r*0.8,cy-r*0.1);ctx.lineTo(cx,cy-r*0.95);ctx.lineTo(cx+r*0.8,cy-r*0.1);ctx.stroke();
          }else{
            ctx.moveTo(cx-r*0.7,cy+r);ctx.lineTo(cx-r*0.7,cy-r);ctx.lineTo(cx+r*0.9,cy-r*0.35);ctx.lineTo(cx-r*0.7,cy+r*0.2);ctx.stroke();
          }
          ctx.restore();return;
        }
        const place=style.placement||'center',padX=6,padY=3;
        const align=place==='label_left'?'left':place==='label_right'?'right':(style.horizontal||'center');
        let x=place==='label_left'?g.a.x+6:place==='label_right'?g.a.x-6:g.a.x;
        const base=place==='above'?'bottom':place==='below'?'top':'middle';
        const vGap=d._qtTrueOpenSpan?3:6;
        let anchorY=place==='above'?g.a.y-vGap:place==='below'?g.a.y+vGap:g.a.y;

        if(d._qtTrueOpenSpan){
          const spA=point(chart,{time:d._qtTrueOpenSpan.x1,price:d.p1.price});
          const spB=point(chart,{time:d._qtTrueOpenSpan.x2,price:d.p1.price});
          const segX1=Number.isFinite(spA.x)?spA.x:x,segX2=Number.isFinite(spB.x)?spB.x:x;
          if(segX2<-120||segX1>width+120){ctx.restore();return;}
          const segW=Math.max(0,segX2-segX1);
          if(!d._qtTrActive&&segW<34){ctx.restore();return;}
          const maxW=ctx.measureText ? lines.reduce((m,l)=>Math.max(m,measure(ctx,l).width),0) : d.text.length*effSize*0.6;
          if(align==='left'&&x<4&&segX2>maxW+10)x=4;
          if(align==='right'&&x>width-4&&segX1<width-maxW-10)x=width-4;
          const trBoxes=Array.isArray(chart._qtTrBoxes)?chart._qtTrBoxes:null;
          if(trBoxes){
            const boxBounds=(cx,ay)=>{
              const bx1=align==='left'?cx:align==='right'?cx-maxW:cx-maxW/2;
              const by1=base==='top'?ay:base==='bottom'?ay-lines.length*lh:ay-lines.length*lh*0.5;
              return {x1:bx1-2,y1:by1-1,x2:bx1+maxW+2,y2:by1+lines.length*lh+1};
            };
            let bnd=boxBounds(x,anchorY);
            const findHit=b=>trBoxes.find(o=>!(b.x2<o.x1||b.x1>o.x2||b.y2<o.y1||b.y1>o.y2));
            let hitBox=findHit(bnd),guard=0;
            while(hitBox&&guard++<6){
              const nextLeft=hitBox.x2+12;
              const nextX=align==='left'?nextLeft:align==='right'?nextLeft+maxW:nextLeft+maxW/2;
              const maxRight=Math.min(width-4,segX2+(d._qtTrActive?44:6));
              if(nextLeft+maxW<=maxRight){x=nextX;bnd=boxBounds(x,anchorY);hitBox=findHit(bnd);}
              else break;
            }
            if(hitBox){
              if(!d._qtTrActive&&(d._qtTier??0)<=1){ctx.restore();return;}
              anchorY+=place==='below'?(lines.length*lh+3):-(lines.length*lh+3);
              bnd=boxBounds(x,anchorY);
            }
            trBoxes.push(bnd);
          }
        } else if(d._qtQLabel){
          let maxW=ctx.measureText ? lines.reduce((m,l)=>Math.max(m,measure(ctx,l).width),0) : lines[0].length*effSize*0.65;
          const halfH=lines.length*lh*0.5;
          if(plotBottom>40&&anchorY+halfH>plotBottom-3)anchorY=plotBottom-halfH-3;
          const qBoxes=Array.isArray(chart._qtQBoxes)?chart._qtQBoxes:null;
          if(qBoxes){
            const collides=w=>qBoxes.some(o=>Math.abs(x-o.x)<(w+o.w)*0.5+5&&Math.abs(anchorY-o.y)<lh*1.4);
            if(collides(maxW)){
              if(lines.length>1){
                lines=[lines[0]];
                effSize=Math.min(effSize,10);lh=effSize*1.2;setFont(effSize);
                maxW=ctx.measureText ? measure(ctx,lines[0]).width : lines[0].length*effSize*0.65;
              }
              if(collides(maxW)){ctx.restore();return;}
            }
            qBoxes.push({x,y:anchorY,w:maxW});
          }
        }

        const startY=base==='bottom'?anchorY-(lines.length-1)*lh:base==='middle'?anchorY-(lines.length-1)*lh*.5:anchorY;
        if(d.labelBg){
          const maxW=lines.reduce((m,l)=>Math.max(m,measure(ctx,l).width),0),boxW=maxW+padX*2,boxH=lines.length*lh+padY*2;
          const bx=align==='left'?x-padX:align==='right'?x-maxW-padX:x-boxW/2;
          const by=base==='top'?anchorY-padY:base==='bottom'?anchorY-lines.length*lh-padY:anchorY-boxH/2;
          ctx.fillStyle=d.labelBg;ctx.fillRect(bx,by,boxW,boxH);
        }
        ctx.textAlign=align;ctx.textBaseline=base;ctx.fillStyle=style.color;
        lines.forEach((text,index)=>qtText(text,x,startY+index*lh));
      }else if(d.type==='text'){
        const { lines: wLines, pad, boxW, boxH } = textBoxSize(ctx, d);
        if(style.fillBackground){
          ctx.fillStyle=rgba(style.backgroundColor||'#2962ff',style.backgroundOpacity??25);
          ctx.fillRect(g.a.x-pad,g.a.y-pad,boxW,boxH);
        }
        if(style.drawBorder){
          ctx.strokeStyle=rgba(style.borderColor||'#787b86',style.borderOpacity??100);
          ctx.lineWidth=crispW(style.borderWidth||1);
          ctx.setLineDash(dash(style.borderStyle||'solid'));
          if(isRealCanvas){
            const sx=snap(g.a.x-pad,ctx.lineWidth),sy=snap(g.a.y-pad,ctx.lineWidth),sr=snap(g.a.x-pad+boxW,ctx.lineWidth),sb=snap(g.a.y-pad+boxH,ctx.lineWidth);
            ctx.strokeRect(sx,sy,sr-sx,sb-sy);
          }else ctx.strokeRect(g.a.x-pad,g.a.y-pad,boxW,boxH);
          ctx.setLineDash([]);
        }
        ctx.textAlign='left';ctx.textBaseline='top';ctx.fillStyle=effTextColor||'#2962ff';
        const useHalo=!resolved.isQtAuto&&resolved.isDarkBg&&!style.fillBackground&&typeof ctx.strokeText==='function';
        wLines.forEach((text,index)=>{
          const ty=g.a.y+index*lh;
          if(useHalo){ctx.save();ctx.lineJoin='round';ctx.lineWidth=2.5;ctx.strokeStyle=haloCol;ctx.strokeText(text,g.a.x,ty);ctx.restore();}
          ctx.fillText(text,g.a.x,ty);
        });
      }else{
        ctx.textAlign=style.horizontal;ctx.fillStyle=effTextColor;
        const useHalo=!resolved.isQtAuto&&resolved.isDarkBg&&!style.fillBackground&&typeof ctx.strokeText==='function';
        const drawLabel=(text,lx,ly)=>{
          if(useHalo){ctx.save();ctx.lineJoin='round';ctx.lineWidth=2.5;ctx.strokeStyle=haloCol;ctx.strokeText(text,lx,ly);ctx.restore();}
          ctx.fillText(text,lx,ly);
        };
        const visL=d._qtQsCell?Math.max(0,left):left,visR=d._qtQsCell?Math.min(width||right,right):right,padEdge=d._qtQsCell?6:EDGE_INSET;
        const x=d.type === 'text'?g.a.x:style.horizontal === 'left'?visL+padEdge:style.horizontal === 'center'?(visL+visR)/2:visR-padEdge;
        if(d.type==='box'&&['top','bottom','inside','middle'].includes(style.vertical)){
          const boxW=visR-visL;
          if(!d._qtQsCell||(boxW>=12&&(!ctx.measureText||measure(ctx,lines[0]).width<=boxW-3))){
            ctx.textBaseline=style.vertical==='top'?'top':style.vertical==='bottom'?'bottom':'middle';
            const isMid=style.vertical==='inside'||style.vertical==='middle';
            const y=style.vertical==='top'?top+4:style.vertical==='bottom'?bottom-4-(lines.length-1)*lh:(top+bottom)/2-(lines.length-1)*lh*.5+(isMid?midOffsetY(lines[0]):0);
            lines.forEach((text,index)=>drawLabel(text,x,y+index*lh));
          }
        }else if(d.type==='line'||d.type==='ray'){
          const seg=d.type==='ray'?clipRay(g.a,g.b,width,plotBottom):lineSegment(g,d.extend,width,plotBottom);
          const clipped=d.type==='ray'?seg:((d.extend&&d.extend!=='none')?clipSegment(seg.a,seg.b,width,plotBottom):seg);
          if(!clipped){ctx.restore();return;}
          let la=clipped.a,lb=clipped.b;
          if(Math.abs(lb.x-la.x)<1e-3&&lb.y>la.y){const tmp=la;la=lb;lb=tmp;}
          const ldx=lb.x-la.x,ldy=lb.y-la.y,sLen=Math.hypot(ldx,ldy);
          const ux=sLen>1e-6?ldx/sLen:1,uy=sLen>1e-6?ldy/sLen:0;
          const angle=sLen>1e-6?(Math.abs(ldx)<1e-3?-Math.PI/2:Math.atan2(ldy,ldx)):0;
          const horiz=style.horizontal==='left'||style.horizontal==='center'?style.horizontal:'right';
          const vert=style.vertical||'above';
          const t=horiz==='left'?0:horiz==='center'?0.5:1;
          const inset=sLen>EDGE_INSET*2?(horiz==='left'?EDGE_INSET:horiz==='right'?-EDGE_INSET:0):0;
          const px=la.x+ldx*t+ux*inset,py=la.y+ldy*t+uy*inset;
          const vBase=(vert==='above'||vert==='top')?'bottom':(vert==='below'||vert==='bottom')?'top':'middle';
          ctx.save();
          ctx.translate(px,py);
          if(angle)ctx.rotate(angle);
          ctx.textAlign=horiz;ctx.textBaseline=vBase;
          const baseOff=vBase==='bottom'?-6-(lines.length-1)*lh:vBase==='top'?6:-(lines.length-1)*lh*0.5+midOffsetY(lines[0]);
          lines.forEach((text,index)=>drawLabel(text,0,baseOff+index*lh));
          ctx.restore();
        }else if(d.type==='hray'){
          const visL=Math.max(0,g.a.x),visR=width;
          if(visR>visL){
            const hx=style.horizontal==='left'?visL+EDGE_INSET:style.horizontal==='center'?(visL+visR)/2:visR-EDGE_INSET;
            const vBase=(style.vertical==='above'||style.vertical==='top')?'bottom':(style.vertical==='below'||style.vertical==='bottom')?'top':'middle';
            ctx.textBaseline=vBase;
            const hy=vBase==='bottom'?g.a.y-6-(lines.length-1)*lh:vBase==='top'?g.a.y+6:g.a.y-(lines.length-1)*lh*0.5+midOffsetY(lines[0]);
            lines.forEach((text,index)=>drawLabel(text,hx,hy+index*lh));
          }
        }else{
          const isMid=d.type!=='text'&&style.vertical!=='above'&&style.vertical!=='below';
          if(isMid)ctx.textBaseline='middle';
          const y=style.vertical === 'above'?top-8-(lines.length-1)*style.size*1.3:style.vertical === 'below'?bottom+style.size+6:d.type === 'text'?g.a.y:(top+bottom)/2-(lines.length-1)*style.size*.65+midOffsetY(lines[0]);
          lines.forEach((text,index)=>drawLabel(text,x,y+index*style.size*1.3));
        }
      }
    }
    ctx.restore();
  }
  return {names,groups,factoryDefaults,defaults,rememberStyle,resetStyle,normalize,visible,logicalIndex,timeAt,point,fromPixel,constrainLinePoint,hex,rgba,geometry,hit,inRect,resolveStroke,draw,clipRay,boxEdges,resizeBox,positionHandles,curveControl,curvePoint,getVisibleTimeBounds,plotRight:plotRightOf,textBoxSize};
})();
if(typeof module !== 'undefined')module.exports=DrawingModel;


/* Shared TradingView-style color palette, persistent custom swatches and HSV custom picker. */
const ColorPicker = (() => {
  const STORAGE_KEY = 'terminal_custom_colors_v1';
  const MAX_CUSTOM = 19;
  const PALETTE = [
    '#ffffff', '#e0e3eb', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#1e222d', '#000000',
    '#f23645', '#ff9800', '#fbc02d', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63',
    '#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0',
    '#f77c80', '#ffb74d', '#fff176', '#81c784', '#66d3c1', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292',
    '#cc2936', '#e65100', '#f9a825', '#2e7d32', '#067361', '#00838f', '#1848cc', '#512da8', '#7b1fa2', '#c2185b',
    '#801922', '#8a3100', '#8d6e00', '#1b5e20', '#03453a', '#004d54', '#0c3299', '#311b92', '#4a148c', '#880e4f'
  ];

  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

  function normalizeHex(raw) {
    const text = String(raw || '').trim().replace(/^#/, '');
    if (/^[0-9a-f]{3}$/i.test(text)) {
      return '#' + [...text].map(c => c + c).join('').toLowerCase();
    }
    if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(text)) {
      return '#' + text.slice(0, 6).toLowerCase();
    }
    return null;
  }

  function parseColor(raw, fallbackOpacity = 100) {
    const fbOp = clamp(Math.round(Number(fallbackOpacity ?? 100)), 0, 100);
    if (!raw || raw === 'transparent') return { hex: '#000000', opacity: raw === 'transparent' ? 0 : fbOp };
    const str = String(raw).trim();
    const hex8 = /^#([0-9a-f]{6})([0-9a-f]{2})$/i.exec(str);
    if (hex8) {
      return {
        hex: '#' + hex8[1].toLowerCase(),
        opacity: Math.round((parseInt(hex8[2], 16) / 255) * 100)
      };
    }
    const hex = normalizeHex(str);
    if (hex) return { hex, opacity: fbOp };
    const rgb = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(str);
    if (rgb) {
      const toHex = n => clamp(Math.round(Number(n)), 0, 255).toString(16).padStart(2, '0');
      const alpha = rgb[4] === undefined ? fbOp : Math.round(clamp(Number(rgb[4]), 0, 1) * 100);
      return { hex: '#' + toHex(rgb[1]) + toHex(rgb[2]) + toHex(rgb[3]), opacity: alpha };
    }
    return { hex: '#2962ff', opacity: fbOp };
  }

  function hexToRgb(hex) {
    const h = normalizeHex(hex) || '#000000';
    return {
      r: parseInt(h.slice(1, 3), 16),
      g: parseInt(h.slice(3, 5), 16),
      b: parseInt(h.slice(5, 7), 16)
    };
  }

  function rgbToHex(r, g, b) {
    const p = n => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
    return '#' + p(r) + p(g) + p(b);
  }

  function hexToHsv(hex) {
    const { r, g, b } = hexToRgb(hex);
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn), d = max - min;
    let h = 0;
    if (d > 0) {
      if (max === rn) h = 60 * (((gn - bn) / d) % 6);
      else if (max === gn) h = 60 * ((bn - rn) / d + 2);
      else h = 60 * ((rn - gn) / d + 4);
      if (h < 0) h += 360;
    }
    return { h, s: max === 0 ? 0 : d / max, v: max };
  }

  function hsvToHex(h, s, v) {
    const hh = ((Number(h) || 0) % 360 + 360) % 360;
    const ss = clamp(Number(s) || 0, 0, 1);
    const vv = clamp(Number(v) || 0, 0, 1);
    const c = vv * ss;
    const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
    const m = vv - c;
    let r = 0, g = 0, b = 0;
    if (hh < 60) { r = c; g = x; }
    else if (hh < 120) { r = x; g = c; }
    else if (hh < 180) { g = c; b = x; }
    else if (hh < 240) { g = x; b = c; }
    else if (hh < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return rgbToHex((r + m) * 255, (g + m) * 255, (b + m) * 255);
  }

  function toCss(hex, opacity = 100) {
    const h = normalizeHex(hex) || '#000000';
    const op = clamp(Math.round(Number(opacity ?? 100)), 0, 100);
    if (op >= 100) return h;
    const { r, g, b } = hexToRgb(h);
    return `rgba(${r}, ${g}, ${b}, ${Number((op / 100).toFixed(2))})`;
  }

  function toHexAlpha(hex, opacity = 100) {
    const h = normalizeHex(hex) || '#000000';
    const op = clamp(Math.round(Number(opacity ?? 100)), 0, 100);
    if (op >= 100) return h;
    return h + clamp(Math.round((op / 100) * 255), 0, 255).toString(16).padStart(2, '0');
  }

  function resolveStore(storage) {
    if (storage) return storage;
    if (typeof Workspace !== 'undefined') return Workspace;
    return null;
  }

  function listCustomColors(storage) {
    const store = resolveStore(storage);
    let raw = null;
    if (store?.read) raw = store.read(STORAGE_KEY, []);
    else if (typeof localStorage !== 'undefined') {
      try { raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); } catch { raw = []; }
    }
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const clean = [];
    for (const item of raw) {
      const h = normalizeHex(item);
      if (h && !seen.has(h)) {
        seen.add(h);
        clean.push(h);
        if (clean.length >= MAX_CUSTOM) break;
      }
    }
    return clean;
  }

  function writeCustomColors(list, storage) {
    const store = resolveStore(storage);
    if (store?.write) { store.write(STORAGE_KEY, list); return; }
    if (typeof localStorage !== 'undefined') {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch {}
    }
  }

  function addCustomColor(hex, storage) {
    const normalized = normalizeHex(hex);
    if (!normalized) return listCustomColors(storage);
    const list = listCustomColors(storage).filter(c => c !== normalized);
    list.push(normalized);
    while (list.length > MAX_CUSTOM) list.shift();
    writeCustomColors(list, storage);
    return list;
  }

  function removeCustomColor(hex, storage) {
    const normalized = normalizeHex(hex);
    const list = listCustomColors(storage).filter(c => c !== normalized);
    writeCustomColors(list, storage);
    return list;
  }

  function keepInView(pop) {
    if (!pop.isConnected) return;
    const vw = globalThis.window?.innerWidth ?? globalThis.innerWidth ?? 1280;
    const vh = globalThis.window?.innerHeight ?? globalThis.innerHeight ?? 800;
    const bounds = pop.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(bounds.left, vw - bounds.width - 8)) + 'px';
    pop.style.top = Math.max(8, Math.min(bounds.top, vh - bounds.height - 8)) + 'px';
  }

  function bindAreaDrag(el, onRatio) {
    let pointer = null;
    const update = event => {
      const r = el.getBoundingClientRect?.() || { left: 0, top: 0, width: 180, height: 180 };
      const rx = clamp((event.clientX - r.left) / (r.width || 1), 0, 1);
      const ry = clamp((event.clientY - r.top) / (r.height || 1), 0, 1);
      onRatio(rx, ry);
    };
    el.addEventListener('pointerdown', event => {
      if (event.button !== 0 || pointer !== null) return;
      event.preventDefault();
      event.stopPropagation();
      el.focus({ preventScroll: true });
      pointer = event.pointerId ?? 1;
      try { el.setPointerCapture?.(pointer); } catch {}
      update(event);
    });
    el.addEventListener('pointermove', event => { if (event.pointerId === pointer) update(event); });
    el.addEventListener('lostpointercapture', event => { if (event.pointerId === pointer) pointer = null; });
  }

  function closeActiveSub(pop) {
    if (pop?._closeCustomSub) return pop._closeCustomSub();
    return false;
  }

  function mount(pop, options = {}) {
    const label = text => typeof ui === 'function' ? ui(text) : text;
    pop.classList.add('tv-color-picker');
    const parsed = parseColor(options.value, options.opacity ?? 100);
    const state = {
      hex: parsed.hex,
      opacity: options.opacity !== undefined ? clamp(Math.round(Number(options.opacity)), 0, 100) : parsed.opacity,
      ...hexToHsv(parsed.hex)
    };
    const showOpacity = options.showOpacity !== false;
    const storage = options.storage;

    const notify = () => {
      const payload = {
        hex: state.hex,
        opacity: state.opacity,
        css: toCss(state.hex, state.opacity),
        hexAlpha: toHexAlpha(state.hex, state.opacity)
      };
      options.onChange?.(payload);
      options.onColor?.(payload.hex);
    };

    const grid = document.createElement('div');
    grid.className = 'tv-palette-grid';
    for (const c of PALETTE) {
      const sw = document.createElement('button');
      sw.type = 'button';
      sw.className = 'tv-palette-swatch';
      sw.style.background = c;
      sw.title = c;
      sw.dataset.hex = c;
      sw.setAttribute('aria-label', c);
      if (c === state.hex) sw.classList.add('selected');
      sw.onclick = () => {
        applyHex(c, { syncHsv: true, syncInput: true });
        notify();
      };
      grid.appendChild(sw);
    }

    const customSection = document.createElement('div');
    customSection.className = 'tv-cp-custom-section';
    const customGrid = document.createElement('div');
    customGrid.className = 'tv-cp-custom-grid';
    customSection.appendChild(customGrid);

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'tv-cp-add-btn';
    addBtn.textContent = label('Custom color');
    addBtn.setAttribute('aria-expanded', 'false');

    let subPanel = null;
    let previewBox = null;
    let hexInput = null;
    let svBox = null;
    let svThumb = null;
    let hueBox = null;
    let opacityRange = null;
    let opacityValue = null;

    const syncSelectionHighlight = () => {
      for (const container of [grid, customGrid]) {
        container.querySelectorAll('.tv-palette-swatch').forEach(el => {
          el.classList.toggle('selected', el.dataset.hex === state.hex);
        });
      }
    };

    const syncSubUI = (syncInputText = true) => {
      if (previewBox) {
        previewBox.style.setProperty?.('--cp-preview', toCss(state.hex, state.opacity));
        previewBox.style.background = toCss(state.hex, state.opacity);
      }
      if (hexInput && syncInputText) hexInput.value = state.hex;
      if (hexInput && syncInputText) hexInput.removeAttribute('aria-invalid');
      if (opacityRange) {
        opacityRange.value = String(state.opacity);
        opacityRange.style?.setProperty?.('--settings-range-progress', state.opacity + '%');
        opacityRange.setAttribute('aria-valuetext', state.opacity + '%');
        opacityValue.textContent = state.opacity + '%';
      }
      if (svBox) svBox.style.backgroundColor = hsvToHex(state.h, 1, 1);
      if (svThumb) {
        svThumb.style.left = `${(state.s * 100).toFixed(2)}%`;
        svThumb.style.top = `${((1 - state.v) * 100).toFixed(2)}%`;
      }
      if (hueBox) {
        hueBox.value = String(Math.round(state.h));
        hueBox.style.setProperty?.('--cp-hue', hsvToHex(state.h, 1, 1));
      }
    };

    function applyHex(hex, { syncHsv = true, syncInput = true } = {}) {
      const norm = normalizeHex(hex);
      if (!norm) return false;
      state.hex = norm;
      if (syncHsv) {
        const hsv = hexToHsv(norm);
        if (hsv.s > 0.001) state.h = hsv.h;
        state.s = hsv.s;
        state.v = hsv.v;
      }
      syncSelectionHighlight();
      syncSubUI(syncInput);
      return true;
    }

    const renderCustomSwatches = () => {
      customGrid.replaceChildren();
      for (const c of listCustomColors(storage)) {
        const wrap = document.createElement('div');
        wrap.className = 'tv-cp-custom-item';
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'tv-palette-swatch';
        sw.style.background = c;
        sw.title = `${c} (right-click to remove)`;
        sw.dataset.hex = c;
        sw.setAttribute('aria-label', `Custom color ${c}`);
        if (c === state.hex) sw.classList.add('selected');
        sw.onclick = () => {
          applyHex(c, { syncHsv: true, syncInput: true });
          notify();
        };
        sw.oncontextmenu = e => {
          e.preventDefault();
          removeCustomColor(c, storage);
          renderCustomSwatches();
        };
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'tv-cp-swatch-del';
        del.innerHTML = '<svg viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="m2 2 6 6m0-6-6 6"/></svg>';
        del.title = `Remove ${c}`;
        del.setAttribute('aria-label', `Remove custom color ${c}`);
        del.onclick = e => {
          e.stopPropagation();
          removeCustomColor(c, storage);
          renderCustomSwatches();
        };
        wrap.append(sw, del);
        customGrid.appendChild(wrap);
      }
      customSection.hidden = !customGrid.childElementCount || !!subPanel;
    };

    const closeSub = () => {
      if (!subPanel) return false;
      const restoreFocus = subPanel.contains(document.activeElement);
      subPanel.remove();
      subPanel = null;
      previewBox = hexInput = svBox = svThumb = hueBox = null;
      grid.hidden = false;
      customSection.hidden = !customGrid.childElementCount;
      addBtn.textContent = label('Custom color');
      addBtn.setAttribute('aria-expanded', 'false');
      keepInView(pop);
      if (restoreFocus) addBtn.focus({ preventScroll: true });
      return true;
    };
    pop._closeCustomSub = closeSub;

    const openSub = (focusInput = false) => {
      const panel = document.createElement('div');
      panel.className = 'tv-cp-panel';
      panel.setAttribute('role', 'group');
      panel.setAttribute('aria-label', label('Custom color'));

      const head = document.createElement('div');
      head.className = 'tv-cp-head';
      previewBox = document.createElement('span');
      previewBox.className = 'tv-cp-preview';
      hexInput = document.createElement('input');
      hexInput.type = 'text';
      hexInput.className = 'tv-cp-hex-input';
      hexInput.setAttribute('aria-label', label('Hex color code'));
      hexInput.maxLength = 9;
      hexInput.spellcheck = false;
      hexInput.autocomplete = 'off';
      const submit = document.createElement('button');
      submit.type = 'button';
      submit.className = 'tv-cp-submit';
      submit.textContent = label('Save swatch');
      head.append(previewBox, hexInput, submit);

      const body = document.createElement('div');
      body.className = 'tv-cp-body';
      svBox = document.createElement('div');
      svBox.className = 'tv-cp-sv';
      svBox.tabIndex = 0;
      svBox.setAttribute('role', 'group');
      svBox.setAttribute('aria-label', label('Color area. Use left and right for saturation and up and down for brightness.'));
      svThumb = document.createElement('span');
      svThumb.className = 'tv-cp-sv-thumb';
      svBox.appendChild(svThumb);

      hueBox = document.createElement('input');
      hueBox.className = 'tv-cp-hue';
      hueBox.type = 'range';
      hueBox.min = '0';
      hueBox.max = '360';
      hueBox.setAttribute('aria-label', label('Hue'));
      body.append(svBox, hueBox);

      panel.append(body, head);
      if (typeof grid.before === 'function') grid.before(panel);
      else if (Array.isArray(pop.children)) {
        panel.parentNode = pop;
        const idx = pop.children.indexOf(grid);
        pop.children.splice(idx >= 0 ? idx : 0, 0, panel);
      } else pop.appendChild(panel);
      subPanel = panel;
      grid.hidden = true;
      customSection.hidden = true;
      addBtn.textContent = label('Preset colors');
      addBtn.setAttribute('aria-expanded', 'true');
      syncSubUI(true);
      keepInView(pop);

      const applyHsv = () => {
        state.hex = hsvToHex(state.h, state.s, state.v);
        syncSelectionHighlight();
        syncSubUI(true);
        notify();
      };
      bindAreaDrag(svBox, (rx, ry) => {
        state.s = rx;
        state.v = 1 - ry;
        applyHsv();
      });
      svBox.onkeydown = event => {
        if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const step = event.shiftKey ? .1 : .01;
        if (event.key === 'ArrowLeft') state.s = clamp(state.s - step, 0, 1);
        if (event.key === 'ArrowRight') state.s = clamp(state.s + step, 0, 1);
        if (event.key === 'ArrowUp') state.v = clamp(state.v + step, 0, 1);
        if (event.key === 'ArrowDown') state.v = clamp(state.v - step, 0, 1);
        applyHsv();
      };
      hueBox.oninput = () => {
        state.h = Number(hueBox.value);
        applyHsv();
      };

      const applyInput = () => {
        const raw = hexInput.value.trim().replace(/^#/, '');
        if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw)) return false;
        if (showOpacity && raw.length === 8) {
          state.opacity = parseColor('#' + raw).opacity;
          options.onOpacity?.(state.opacity);
        }
        applyHex(raw, { syncInput: false });
        return true;
      };
      hexInput.oninput = () => {
        hexInput.removeAttribute('aria-invalid');
        const raw = hexInput.value.trim().replace(/^#/, '');
        if (raw.length >= 6 && applyInput()) notify();
      };

      const commitCustom = () => {
        if (!applyInput()) {
          hexInput.setAttribute('aria-invalid', 'true');
          hexInput.focus();
          return;
        }
        syncSubUI(true);
        addCustomColor(state.hex, storage);
        renderCustomSwatches();
        notify();
        closeSub();
        customGrid.querySelector('.selected')?.focus({ preventScroll: true });
      };

      hexInput.onkeydown = e => {
        if (e.key === 'Enter') { e.preventDefault(); commitCustom(); }
        else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeSub(); }
      };
      submit.onclick = e => {
        e.stopPropagation();
        commitCustom();
      };

      if (focusInput) {
        hexInput.focus({ preventScroll: true });
        hexInput.select();
      }
    };

    addBtn.onclick = e => {
      e.stopPropagation();
      if (!closeSub()) openSub(true);
    };

    renderCustomSwatches();
    pop.append(addBtn, grid, customSection);

    if (showOpacity) {
      const row = document.createElement('div');
      row.className = 'tv-pop-row';
      const lbl = document.createElement('span');
      lbl.textContent = label('Opacity');
      const range = document.createElement('input');
      range.type = 'range';
      range.min = '0';
      range.max = '100';
      range.value = String(state.opacity);
      range.style.setProperty('--settings-range-progress', state.opacity + '%');
      range.setAttribute('aria-label', label('Opacity'));
      const val = document.createElement('span');
      val.className = 'tv-pop-val';
      val.textContent = state.opacity + '%';
      opacityRange = range;
      opacityValue = val;
      range.oninput = () => {
        state.opacity = clamp(Math.round(Number(range.value)), 0, 100);
        range.style.setProperty('--settings-range-progress', state.opacity + '%');
        syncSubUI(false);
        if (options.onOpacity) options.onOpacity(state.opacity);
        notify();
      };
      row.append(lbl, range, val);
      pop.appendChild(row);
    }

    return {
      setHex: hex => applyHex(hex, { syncHsv: true, syncInput: true }),
      closeSub,
      getState: () => ({ ...state })
    };
  }

  return {
    PALETTE,
    STORAGE_KEY,
    normalizeHex,
    parseColor,
    hexToHsv,
    hsvToHex,
    toCss,
    toHexAlpha,
    listCustomColors,
    addCustomColor,
    removeCustomColor,
    closeActiveSub,
    mount
  };
})();

if (typeof module !== 'undefined') module.exports = ColorPicker;


/* Shared template persistence and menu/dialog UI for chart themes and drawing tools. */
const TemplateMenu = (() => {
  const CHART_KEY = 'terminal_chart_templates_v1';
  const LEGACY_CHART_KEY = 'terminal_chart_template_v1';
  const DRAWING_KEY = 'drawing_templates_v1';
  const FORBIDDEN = ['__proto__', 'constructor', 'prototype'];

  function assertName(raw) {
    const name = String(raw || '').trim();
    if (!name) throw new Error('Nhập tên template.');
    if (name.length > 64) throw new Error('Tên template tối đa 64 ký tự.');
    if (FORBIDDEN.includes(name)) throw new Error('Tên template không hợp lệ.');
    return name;
  }

  function clone(value) {
    return typeof structuredClone === 'function' ? structuredClone(value) : JSON.parse(JSON.stringify(value));
  }

  /** Built-in chart appearance presets disabled; only user-saved templates are listed. */
  function chartPresets() {
    return [];
  }

  /** Return all built-in presets and user-saved chart templates. */
  function listChartTemplates(Workspace, ChartAppearance, symbol) {
    const stored = Workspace.read(CHART_KEY, {});
    const userMap = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
    const items = [...chartPresets(ChartAppearance, symbol)];
    for (const [name, data] of Object.entries(userMap)) {
      if (data && typeof data === 'object' && !FORBIDDEN.includes(name)) {
        const idx = items.findIndex(x => x.name === name);
        const entry = { name, data: clone(data), builtin: false };
        if (idx >= 0) items[idx] = entry;
        else items.push(entry);
      }
    }
    const legacy = Workspace.read(LEGACY_CHART_KEY, null);
    if (legacy && typeof legacy === 'object' && !Array.isArray(legacy) && !userMap['Saved template']) {
      items.push({ name: 'Saved template', data: clone(legacy), builtin: false, legacy: true });
    }
    return items;
  }

  function saveChartTemplate(Workspace, ChartAppearance, rawName, settings) {
    const name = assertName(rawName);
    const validated = ChartAppearance.validate(clone(settings));
    const { session: _s, ...themeData } = validated;
    const stored = Workspace.read(CHART_KEY, {});
    const next = stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...stored } : {};
    next[name] = themeData;
    if (!Workspace.write(CHART_KEY, next)) throw new Error('Không lưu được chart template.');
    return name;
  }

  function deleteChartTemplate(Workspace, name, legacy = false) {
    if (legacy) {
      Workspace.write(LEGACY_CHART_KEY, null);
      return true;
    }
    const stored = Workspace.read(CHART_KEY, {});
    const next = stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...stored } : {};
    delete next[name];
    return Workspace.write(CHART_KEY, next);
  }

  function normDrawingType(type) {
    return type === 'short_position' ? 'position' : String(type || '');
  }

  /** Built-in drawing presets disabled; only user-saved templates are listed. */
  function drawingPresets() {
    return [];
  }

  /** Strip geometry and per-instance flags when storing a drawing template. */
  function cleanDrawingStyle(draft) {
    const { id, type, side, p1, p2, p3, points, locked, hidden, title, isTemp, anchorX, anchorY, ...style } = clone(draft);
    return style;
  }

  function applyDrawingStyle(DrawingModel, target, style, isDefault = false) {
    const base = clone(target);
    const patch = clone(style);
    const merged = DrawingModel.normalize({
      ...base,
      ...patch,
      ...(base.type === 'position' || base.type === 'short_position' ? { _statsV2: true } : {}),
      id: base.id,
      type: base.type,
      ...(base.side ? { side: base.side } : {}),
      p1: base.p1,
      p2: base.p2,
      p3: base.p3,
      points: base.points,
      anchorX: base.anchorX,
      anchorY: base.anchorY,
      locked: base.locked,
      hidden: base.hidden,
      title: base.title
    });
    merged.text = isDefault ? (base.text || '') : (patch.text ? patch.text : (base.text || ''));
    return merged;
  }

  function listDrawingTemplates(Workspace, type) {
    const key = normDrawingType(type);
    const stored = Workspace.read(DRAWING_KEY, {});
    const group = stored && typeof stored === 'object' ? stored[key] : null;
    if (!group || typeof group !== 'object') return [];
    return Object.entries(group)
      .filter(([name, data]) => data && typeof data === 'object' && !FORBIDDEN.includes(name))
      .map(([name, data]) => ({ name, data: clone(data), builtin: false }));
  }

  function listDrawingMenuItems(Workspace, type) {
    const items = [...drawingPresets(type)];
    for (const saved of listDrawingTemplates(Workspace, type)) {
      const idx = items.findIndex(x => x.name === saved.name);
      if (idx >= 0) items[idx] = saved;
      else items.push(saved);
    }
    return items;
  }

  function saveDrawingTemplate(Workspace, type, rawName, draft) {
    const key = normDrawingType(type);
    const name = assertName(rawName);
    const stored = Workspace.read(DRAWING_KEY, {});
    const next = stored && typeof stored === 'object' && !Array.isArray(stored) ? { ...stored } : {};
    next[key] = next[key] && typeof next[key] === 'object' ? { ...next[key] } : {};
    next[key][name] = cleanDrawingStyle(draft);
    if (!Workspace.write(DRAWING_KEY, next)) throw new Error('Không lưu được drawing template.');
    return name;
  }

  function deleteDrawingTemplate(Workspace, type, name) {
    const key = normDrawingType(type);
    const stored = Workspace.read(DRAWING_KEY, {});
    if (!stored?.[key]) return true;
    const next = { ...stored, [key]: { ...stored[key] } };
    delete next[key][name];
    return Workspace.write(DRAWING_KEY, next);
  }

  let activeSaveModal = null;
  function openSaveDialog({ title = 'Save template', defaultValue = '', placeholder = 'Template name', opener = document.activeElement, onSave }) {
    activeSaveModal?.remove();
    const modal = document.createElement('div');
    modal.className = 'modal show tv-template-save-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-label', title);
    modal.innerHTML = `<div class="modal-content tv-save-dialog">
      <div class="modal-header"><span></span><button type="button" class="modal-close" aria-label="Close">×</button></div>
      <form class="tv-save-form">
        <div class="modal-body">
          <label class="tv-save-label">Template name<input type="text" class="tv-save-input" maxlength="64" autocomplete="off"></label>
          <p class="tv-save-error" role="alert"></p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn-secondary tv-save-cancel">Cancel</button>
          <button type="submit" class="btn-primary">Save</button>
        </div>
      </form>
    </div>`;
    modal.querySelector('.modal-header span').textContent = title;
    const input = modal.querySelector('.tv-save-input');
    input.placeholder = placeholder;
    input.value = defaultValue;
    const errorEl = modal.querySelector('.tv-save-error');
    const close = () => {
      modal.remove();
      if (activeSaveModal === modal) activeSaveModal = null;
      opener?.focus?.();
    };
    modal.querySelector('.modal-close').onclick = close;
    modal.querySelector('.tv-save-cancel').onclick = close;
    modal.addEventListener('click', e => { if (e.target === modal) close(); });
    modal.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    modal.querySelector('form').onsubmit = e => {
      e.preventDefault();
      try {
        onSave(input.value);
        close();
      } catch (err) {
        errorEl.textContent = err.message;
        input.focus();
      }
    };
    document.body.appendChild(modal);
    activeSaveModal = modal;
    input.focus();
    input.select();
    return modal;
  }

  /** Populate a menu container with Save As, Apply Defaults, and template rows (with delete). */
  function buildMenuItems(container, { getItems, saveLabel = 'Save as…', defaultLabel = 'Apply defaults', onSaveAs, onDefault, onApplyAll, onApply, onDelete, onDone }) {
    const render = () => {
      container.replaceChildren();
      const addAction = (label, handler, cls = '') => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'menuitem');
        if (cls) b.className = cls;
        const span = document.createElement('span');
        span.textContent = label;
        b.appendChild(span);
        b.onclick = e => {
          e.stopPropagation();
          onDone?.();
          handler();
        };
        container.appendChild(b);
      };
      if (onSaveAs) addAction(saveLabel, onSaveAs, 'tv-tpl-action');
      if (onDefault) addAction(defaultLabel, onDefault, 'tv-tpl-action');
      if (onApplyAll) addAction('Apply all charts', onApplyAll, 'tv-tpl-action');
      const items = getItems() || [];
      const div = document.createElement('div');
      div.className = 'chart-context-divider';
      div.setAttribute('role', 'separator');
      container.appendChild(div);
      if (!items.length) {
        const empty = document.createElement('div');
        empty.className = 'tv-tpl-empty';
        empty.textContent = 'Chưa có template đã lưu';
        container.appendChild(empty);
        return;
      }
      for (const item of items) {
        const row = document.createElement('div');
        row.className = 'tv-tpl-row'+(item.builtin?'':' tv-tpl-saved');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tv-tpl-apply';
        btn.setAttribute('role', 'menuitem');
        const labelSpan = document.createElement('span');
        labelSpan.textContent = item.name;
        labelSpan.className='tv-tpl-name';
        if(!item.builtin){
          const icon=document.createElement('span');icon.className='tv-tpl-saved-icon';icon.setAttribute('aria-hidden','true');
          icon.innerHTML='<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="14" height="14" rx="3"/><path d="M3 8h14M8 8v9"/></svg>';
          btn.appendChild(icon);
        }
        btn.appendChild(labelSpan);
        if (item.builtin) {
          const badge = document.createElement('kbd');
          badge.textContent = 'Preset';
          btn.appendChild(badge);
        }
        btn.onclick = e => {
          e.stopPropagation();
          onDone?.();
          onApply(item);
        };
        row.appendChild(btn);
        if (!item.builtin && onDelete) {
          const del = document.createElement('button');
          del.type = 'button';
          del.className = 'tv-tpl-delete';
          del.innerHTML = '<svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h12M8 3.5h4L13 6H7l1-2.5ZM5.5 6l.7 10h7.6l.7-10M8.5 9v4M11.5 9v4"/></svg>';
          del.title = `Delete ${item.name}`;
          del.setAttribute('aria-label', `Delete template ${item.name}`);
          del.onclick = e => {
            e.stopPropagation();
            onDelete(item);
            render();
          };
          row.appendChild(del);
        }
        container.appendChild(row);
      }
    };
    render();
    return render;
  }

  let activePopup = null;
  let cachedBgToken = '', cachedSolidBg = '';
  function resolveSolidBg() {
    const _qtHtmlEl = document.querySelector('qt-html') || document.documentElement;
    const rawToken = typeof getComputedStyle === 'function' && _qtHtmlEl
      ? getComputedStyle(_qtHtmlEl).getPropertyValue('--bg').trim()
      : '';
    if (rawToken && rawToken === cachedBgToken && cachedSolidBg) return cachedSolidBg;
    const surface = document.createElement('span');
    surface.style.color = 'var(--bg)';
    surface.style.display = 'none';
    document.body.appendChild(surface);
    const resolved = getComputedStyle(surface).color;
    surface.remove();
    const channels = resolved.match(/^rgba?\(([^)]+)\)/)?.[1]?.split(',').slice(0, 3);
    cachedBgToken = rawToken;
    cachedSolidBg = channels?.length === 3 ? 'rgb(' + channels.join(',') + ')' : resolved;
    return cachedSolidBg;
  }

  function closePopup(focusOpener = false) {
    if (!activePopup) return;
    const { el, cleanup, anchor } = activePopup;
    activePopup = null;
    cleanup();
    try { if (typeof el.hidePopover === 'function') el.hidePopover(); } catch {}
    if(typeof TerminalSurfaceMotion!=='undefined')TerminalSurfaceMotion.remove(el);else el.remove();
    if (anchor) anchor.setAttribute('aria-expanded', 'false');
    if (focusOpener) anchor?.focus?.();
  }

  function openPopup({ anchor, prefer = 'above', ...menuOpts }) {
    const sameAnchor = activePopup?.anchor === anchor;
    closePopup(false);
    if (sameAnchor || !anchor) return null;
    const pop = document.createElement('div');
    pop.className = 'tv-template-menu chart-context-menu';
    pop.setAttribute('role', 'menu');
    pop.setAttribute('aria-label', 'Templates');
    if(typeof pop.showPopover==='function')pop.setAttribute('popover','manual');
    if (anchor) anchor.setAttribute('aria-expanded', 'true');
    buildMenuItems(pop, { ...menuOpts, onDone: () => closePopup(false) });
    document.body.appendChild(pop);
    // Native top layer prevents settings descendants from painting over the menu.
    if(typeof pop.showPopover==='function'){try{pop.showPopover();}catch{}}
    const solid=resolveSolidBg();
    pop.style.setProperty('background',solid,'important');
    pop.style.setProperty('opacity','1','important');
    const rect = anchor.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    const margin = 8;
    const left = Math.max(margin, Math.min(window.innerWidth - popRect.width - margin, rect.left));
    let top = prefer === 'above' ? rect.top - popRect.height - 6 : rect.bottom + 6;
    if (top < margin) top = Math.min(window.innerHeight - popRect.height - margin, rect.bottom + 6);
    if (top + popRect.height > window.innerHeight - margin) top = Math.max(margin, rect.top - popRect.height - 6);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    pop.dataset.menuSide=top<rect.top?'above':'below';
    const onPointerDown = e => {
      if (!pop.contains(e.target) && !anchor.contains(e.target)) closePopup(false);
    };
    const onKeyDown = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePopup(true); return; }
      const items = [...pop.querySelectorAll('button[role="menuitem"]:not([disabled])')];
      if (!items.length || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      e.stopPropagation();
      const idx = items.indexOf(document.activeElement);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (idx + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    };
    const onResize = () => closePopup(false);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onResize);
    activePopup = {
      el: pop,
      anchor,
      cleanup: () => {
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('keydown', onKeyDown, true);
        window.removeEventListener('resize', onResize);
      }
    };
    pop.querySelector('button[role="menuitem"]')?.focus();
    return pop;
  }

  return {
    CHART_KEY,
    LEGACY_CHART_KEY,
    DRAWING_KEY,
    assertName,
    chartPresets,
    listChartTemplates,
    saveChartTemplate,
    deleteChartTemplate,
    cleanDrawingStyle,
    applyDrawingStyle,
    drawingPresets,
    listDrawingTemplates,
    listDrawingMenuItems,
    saveDrawingTemplate,
    deleteDrawingTemplate,
    buildMenuItems,
    openPopup,
    closePopup,
    openSaveDialog
  };
})();
if (typeof module !== 'undefined') module.exports = TemplateMenu;


class DrawingSettings {
  static PALETTE = [
    '#ffffff', '#e0e3eb', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#1e222d', '#000000',
    '#f23645', '#ff9800', '#fbc02d', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63',
    '#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0',
    '#f77c80', '#ffb74d', '#fff176', '#81c784', '#66d3c1', '#4dd0e1', '#5b9cf6', '#9575cd', '#ba68c8', '#f06292',
    '#cc2936', '#e65100', '#f9a825', '#2e7d32', '#067361', '#00838f', '#1848cc', '#512da8', '#7b1fa2', '#c2185b',
    '#801922', '#8a3100', '#8d6e00', '#1b5e20', '#03453a', '#004d54', '#0c3299', '#311b92', '#4a148c', '#880e4f'
  ];

  static STROKE_SPECS = [
    { id: 'border', label: 'Border', types: 'box,line,ray,hline,hray,vline,curve,fib,position,measure,brush', colorPath: 'borderColor', opacityPath: 'strokeOpacity', widthPath: 'width', stylePath: 'lineStyle', syncColor: true },
    { id: 'middleLine', label: 'Middle line', types: 'box', checkPath: 'middleLine.enabled', colorPath: 'middleLine.color', opacityPath: 'middleLine.opacity', widthPath: 'middleLine.width', stylePath: 'middleLine.style' },
    { id: 'fibTrendline', label: 'Trend line', types: 'fib', checkPath: 'fibTrendline.visible', colorPath: 'fibTrendline.color', opacityPath: 'fibTrendline.opacity', widthPath: 'fibTrendline.width', stylePath: 'fibTrendline.style' },
    { id: 'fill', label: 'Background', types: 'box,measure,brush', checkPath: 'fillEnabled', colorPath: 'fillColor', opacityPath: 'fillOpacity' },
    { id: 'profit', label: 'Profit zone', types: 'position', colorPath: 'profitColor', opacityPath: 'profitOpacity' },
    { id: 'stop', label: 'Stop zone', types: 'position', colorPath: 'stopColor', opacityPath: 'stopOpacity' },
    { id: 'text', label: 'Text color', types: 'box,line,ray,hline,hray,vline,text,position', colorPath: 'textStyle.color', opacityPath: 'textStyle.opacity' },
    { id: 'vpVol', label: 'Volume (VA)', types: 'volume_profile', colorPath: 'vpVolColor', opacityPath: 'vpInsideOpacity' },
    { id: 'vpOutVol', label: 'Volume (Out)', types: 'volume_profile', colorPath: 'vpOutVolColor', opacityPath: 'vpOutsideOpacity' },
    { id: 'vpUp', label: 'Ask / +Delta', types: 'volume_profile', colorPath: 'vpUpColor' },
    { id: 'vpDown', label: 'Bid / -Delta', types: 'volume_profile', colorPath: 'vpDownColor' },
    { id: 'vpPoc', label: 'POC', types: 'volume_profile', checkPath: 'vpShowPoc', colorPath: 'vpPocColor', opacityPath: 'vpPocOpacity', widthPath: 'vpPocWidth', stylePath: 'vpPocStyle' },
    { id: 'vpDeltaPoc', label: 'Delta POC', types: 'volume_profile', checkPath: 'vpShowDeltaPoc', colorPath: 'vpDeltaPocColor', opacityPath: 'vpDeltaPocOpacity', widthPath: 'vpDeltaPocWidth', stylePath: 'vpDeltaPocStyle' },
    { id: 'vpVah', label: 'VAH', types: 'volume_profile', checkPath: 'vpShowVa', colorPath: 'vpVahColor', opacityPath: 'vpVahOpacity', widthPath: 'vpVahWidth', stylePath: 'vpVahStyle' },
    { id: 'vpVal', label: 'VAL', types: 'volume_profile', colorPath: 'vpValColor', opacityPath: 'vpValOpacity', widthPath: 'vpValWidth', stylePath: 'vpValStyle' },
    { id: 'vpVwap', label: 'VWAP', types: 'volume_profile', checkPath: 'vpShowVwap', colorPath: 'vpVwapColor', opacityPath: 'vpVwapOpacity', widthPath: 'vpVwapWidth', stylePath: 'vpVwapStyle' },
    { id: 'textBg', label: 'Background', types: 'text', checkPath: 'textStyle.fillBackground', colorPath: 'textStyle.backgroundColor', opacityPath: 'textStyle.backgroundOpacity' },
    { id: 'textBorder', label: 'Border', types: 'text', checkPath: 'textStyle.drawBorder', colorPath: 'textStyle.borderColor', opacityPath: 'textStyle.borderOpacity', widthPath: 'textStyle.borderWidth', stylePath: 'textStyle.borderStyle' }
  ];

  constructor(editor) {
    this.editor = editor;
    this.pills = new Map();
    this.root = document.createElement('div');
    this.root.className = 'modal drawing-settings';
    this.root.id = 'drawing-settings';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');

    const pillHtml = id => {
      const s = DrawingSettings.STROKE_SPECS.find(x => x.id === id);
      const cls = s.widthPath ? 'tv-pill-btn tv-pill-stroke' : 'tv-pill-btn tv-pill-color';
      const lineSvg = s.widthPath ? '<svg class="tv-stroke-preview" viewBox="0 0 36 14" aria-hidden="true"><line x1="2" y1="7" x2="34" y2="7" stroke="currentColor" stroke-linecap="round"/></svg>' : '';
      return `<button type="button" class="${cls}" data-pill="${id}" aria-haspopup="dialog" aria-label="${s.label || 'Text color'}"><span class="tv-swatch"><span class="tv-swatch-fill"></span></span>${lineSvg}</button>`;
    };
    const tvRow = (labelHtml, controlHtml, types) => `<div data-types="${types}" class="tv-row"><div class="tv-row-label">${labelHtml}</div><div class="tv-row-ctrl">${controlHtml}</div></div>`;
    const check = (label, path) => `<label class="drawing-check"><input data-field="${path}" type="checkbox"><span>${label}</span></label>`;
    const selectOpts = options => options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
    const visRows = Object.entries(DrawingModel.groups).map(([k, max]) =>
      `<div class="visibility-row"><label><input type="checkbox" data-field="visibility.${k}.enabled">${k[0].toUpperCase() + k.slice(1)}</label>${max === 1 ? '' : `<input aria-label="${k} minimum" type="number" data-field="visibility.${k}.min" min="1" max="${max}"><div class="visibility-sliders"><input aria-label="${k} range start" type="range" data-mirror="visibility.${k}.min" min="1" max="${max}"><input aria-label="${k} range end" type="range" data-mirror="visibility.${k}.max" min="1" max="${max}"></div><input aria-label="${k} maximum" type="number" data-field="visibility.${k}.max" min="1" max="${max}">`}</div>`
    ).join('');

    this.root.innerHTML = `<div class="modal-content drawing-dialog">
      <div class="modal-header">
        <div class="drawing-title-wrap">
          <span id="drawing-settings-title"></span>
          <input id="drawing-title-input" type="text" maxlength="64" aria-label="Drawing name" hidden>
          <button type="button" id="drawing-rename" class="drawing-rename-btn" title="Rename" aria-label="Rename drawing"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg></button>
        </div>
        <button type="button" class="modal-close" aria-label="Close drawing settings"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>
      </div>
      <div class="drawing-tabs" role="tablist">${['Style', 'Text', 'Coordinates', 'Visibility'].map((tab, i) => `<button type="button" role="tab" data-tab="${tab.toLowerCase()}" aria-selected="${i === 0}">${tab}</button>`).join('')}</div>
      <div class="modal-body drawing-panel" data-panel="style">
        ${tvRow('<span>Extend</span>', `<select data-field="extend" aria-label="Extend">${selectOpts([['none', "Don't extend"], ['left', 'Extend left'], ['right', 'Extend right'], ['both', 'Extend both']])}</select>`, 'box,line,fib')}
        ${tvRow('<label class="tv-check-label"><input id="drawing-border-enabled" data-field="borderEnabled" type="checkbox"><span id="drawing-stroke-label">Border</span></label>', pillHtml('border'), 'box,line,ray,hline,hray,vline,curve,fib,position,measure,brush')}
        ${tvRow('<label class="tv-check-label"><input data-field="middleLine.enabled" type="checkbox"><span>Middle line</span></label>', pillHtml('middleLine'), 'box')}
        ${tvRow('<label class="tv-check-label"><input data-field="fillEnabled" type="checkbox"><span>Background</span></label>', pillHtml('fill'), 'box,measure,brush')}
        ${tvRow('<span>Show time</span>', '<input type="checkbox" data-field="showTime" aria-label="Show time">', 'vline')}
        ${tvRow('<span>Profit zone</span>', pillHtml('profit'), 'position')}
        ${tvRow('<span>Stop zone</span>', pillHtml('stop'), 'position')}
        ${tvRow('<span>Text</span>', `<div class="tv-align-pair">${pillHtml('text')}<select data-field="textStyle.size" aria-label="Position font size">${[8, 10, 11, 12, 14, 16, 18, 20, 22, 24].map(n => `<option value="${n}">${n}</option>`).join('')}</select></div>`, 'position')}
        ${tvRow('<span>Position side</span>', `<select data-field="side" aria-label="Position side">${selectOpts([['long', 'Long'], ['short', 'Short']])}</select>`, 'position')}
        ${tvRow('<span>Account size</span>', '<input type="number" step="any" min="1" data-field="accountSize" aria-label="Account size">', 'position')}
        ${tvRow('<span>Risk</span>', `<div class="tv-align-pair"><input type="number" step="any" min="0.01" data-field="risk" aria-label="Risk"><select data-field="riskDisplayMode" aria-label="Risk display mode">${selectOpts([['money', 'Money ($)'], ['percents', 'Percent (%)']])}</select></div>`, 'position')}
        ${tvRow('<span>Stats display</span>', `<div class="drawing-line-stats">${check('Always show stats', 'alwaysShowStats')}${check('Compact stats', 'compact')}${check('Price labels', 'showPriceLabels')}</div>`, 'position')}
        ${tvRow('<label class="tv-check-label"><input data-field="fibTrendline.visible" type="checkbox"><span>Trend line</span></label>', pillHtml('fibTrendline'), 'fib')}
        <div data-types="fib" class="fib-levels-section"><div id="drawing-fib-levels" class="fib-levels-grid"></div></div>
        ${tvRow('<label class="tv-check-label"><input id="drawing-fib-onecolor" type="checkbox"><span>Use one color</span></label>', '<button type="button" id="drawing-fib-allcolor" class="tv-pill-btn tv-pill-color" aria-haspopup="dialog" aria-label="Use one color"><span class="tv-swatch"><span class="tv-swatch-fill" style="background:#787b86"></span></span></button>', 'fib')}
        ${tvRow('<label class="tv-check-label"><input data-field="fillEnabled" type="checkbox"><span>Background</span></label>', '<input type="range" min="0" max="100" step="1" data-field="fillOpacity" aria-label="Background opacity">', 'fib')}
        ${tvRow('<span>Reverse</span>', '<input type="checkbox" data-field="reverse" aria-label="Reverse">', 'fib')}
        ${tvRow('<span>Prices</span>', '<input type="checkbox" data-field="showPrices" aria-label="Prices">', 'fib')}
        ${tvRow('<label class="tv-check-label"><input data-field="showCoeffs" type="checkbox"><span>Levels</span></label>', `<select data-field="coeffsAsPercents" aria-label="Levels format">${selectOpts([['false', 'Values'], ['true', 'Percents']])}</select>`, 'fib')}
        ${tvRow('<span>Labels</span>', `<div class="tv-align-pair"><select data-field="horzLabelsAlign" aria-label="Horizontal labels align">${selectOpts([['left', 'Left'], ['center', 'Center'], ['right', 'Right']])}</select><select data-field="vertLabelsAlign" aria-label="Vertical labels align">${selectOpts([['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']])}</select></div>`, 'fib')}
        ${tvRow('<span>Font size</span>', `<select data-field="labelFontSize" aria-label="Font size">${[8, 10, 11, 12, 14, 16, 18, 20, 22, 24].map(n => `<option value="${n}">${n}</option>`).join('')}</select>`, 'fib')}
        <div data-types="line,ray" class="drawing-stats-group"><div class="tv-section-label">Stats</div><div class="drawing-line-stats">${check('Price range', 'stats.price')}${check('Percent change', 'stats.percent')}${check('Bars range', 'stats.bars')}${check('Date / time range', 'stats.time')}${check('Middle point', 'stats.middle')}</div></div>
        ${tvRow('<span>VBP Type</span>', `<div class="tv-align-pair"><select data-field="vpVolumeMode" aria-label="VBP Type">${selectOpts([['total', 'Volume'], ['bid_ask', 'Ask / Bid Volume'], ['delta', 'Delta Profile'], ['delta_total', 'Delta + Total Volume'], ['delta_pct', 'Delta Percentage']])}</select><select data-field="vpColorMethod" aria-label="Color method">${selectOpts([['gradient', 'Gradient'], ['fixed', 'Fixed']])}</select></div>`, 'volume_profile')}
        ${tvRow('<span>Tick Grouping</span>', `<div class="tv-align-pair"><select data-field="vpRowLayout" aria-label="Tick grouping">${selectOpts([['auto', 'Automatic'], ['ticks', 'Manual Ticks'], ['rows', 'Fixed Rows']])}</select><input type="number" step="1" min="1" max="300" data-field="vpRowSize" aria-label="Ticks or rows"><input type="number" step="1" min="1" max="10" data-field="vpAutoFactor" aria-label="Auto group factor" title="Auto group factor (1-10)"></div>`, 'volume_profile')}
        ${tvRow('<span>Value Area (%) &amp; Min Filter</span>', `<div class="tv-align-pair"><input type="number" step="1" min="10" max="99" data-field="vpValueAreaPct" aria-label="Value Area %"><input type="number" step="1" min="0" data-field="vpMinVolFilter" aria-label="Min volume filter" title="Min volume filter"></div>`, 'volume_profile')}
        ${tvRow('<span>Placement &amp; Width</span>', `<div class="tv-align-pair"><select data-field="vpPlacement" aria-label="Profile placement">${selectOpts([['left', 'Left'], ['right', 'Right']])}</select><input type="number" step="5" min="10" max="100" data-field="vpWidthPct" aria-label="Width %"></div>`, 'volume_profile')}
        ${tvRow('<span>Volume VA / Out</span>', `<div class="tv-align-pair">${pillHtml('vpVol')}${pillHtml('vpOutVol')}</div>`, 'volume_profile')}
        ${tvRow('<span>Ask (+Δ) / Bid (-Δ)</span>', `<div class="tv-align-pair">${pillHtml('vpUp')}${pillHtml('vpDown')}</div>`, 'volume_profile')}
        ${tvRow('<label class="tv-check-label"><input data-field="vpShowPoc" type="checkbox"><span>POC &amp; Delta POC</span></label>', `<div class="tv-align-pair">${pillHtml('vpPoc')}${check('dPOC', 'vpShowDeltaPoc')}${pillHtml('vpDeltaPoc')}</div>`, 'volume_profile')}
        ${tvRow('<label class="tv-check-label"><input data-field="vpShowVa" type="checkbox"><span>VAH / VAL &amp; VWAP</span></label>', `<div class="tv-align-pair">${pillHtml('vpVah')}${pillHtml('vpVal')}${check('VWAP', 'vpShowVwap')}${pillHtml('vpVwap')}</div>`, 'volume_profile')}
        ${tvRow('<span>Deep Profile Features</span>', `<div class="drawing-line-stats">${check('Histogram', 'vpShowHistogram')}${check('Naked POC', 'vpNakedPoc')}${check('Dev POC', 'vpShowDevPoc')}${check('VA Fill', 'vpShowVaFill')}${check('HVN / LVN', 'vpShowNodes')}${check('Bar Values', 'vpShowValues')}${check('Labels', 'vpShowLabels')}${check('Extend POC', 'vpExtendPocRight')}${check('Extend VA', 'vpExtendVaRight')}</div>`, 'volume_profile')}
      </div>
      <div class="modal-body drawing-panel" data-panel="text" hidden>
        <div class="drawing-text-toolbar">
          ${pillHtml('text')}
          <select data-field="textStyle.size" aria-label="Text size">${[10, 11, 12, 14, 16, 20, 24, 28, 32, 40].map(n => `<option value="${n}">${n}</option>`).join('')}</select>
          <button type="button" class="tv-format-btn" data-toggle="textStyle.bold" aria-pressed="false" aria-label="Bold"><strong>B</strong></button>
          <button type="button" class="tv-format-btn" data-toggle="textStyle.italic" aria-pressed="false" aria-label="Italic"><em>I</em></button>
        </div>
        <textarea id="drawing-text" aria-label="Drawing text" placeholder="Add text" spellcheck="false"></textarea>
        ${tvRow('<label class="tv-check-label"><input data-field="textStyle.fillBackground" type="checkbox"><span>Background</span></label>', pillHtml('textBg'), 'text')}
        ${tvRow('<label class="tv-check-label"><input data-field="textStyle.drawBorder" type="checkbox"><span>Border</span></label>', pillHtml('textBorder'), 'text')}
        ${tvRow('<label class="tv-check-label"><input data-field="textStyle.wordWrap" type="checkbox"><span>Text wrap</span></label>', '', 'text')}
        ${tvRow('<label class="tv-check-label"><input data-field="anchored" type="checkbox"><span>Anchor</span></label>', '', 'text')}
        ${tvRow('<span>Text orientation</span>', `<select data-field="textStyle.orientation" aria-label="Text orientation">${selectOpts([['horizontal', 'Horizontal'], ['vertical', 'Vertical']])}</select>`, 'vline')}
        ${tvRow('<span>Text alignment</span>', `<div class="tv-align-pair"><select data-field="textStyle.vertical" data-types="box,line,ray,hline,hray,vline" aria-label="Vertical alignment">${selectOpts([['inside', 'Inside'], ['above', 'Above'], ['below', 'Below'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']])}</select><select data-field="textStyle.horizontal" aria-label="Horizontal alignment">${selectOpts([['left', 'Left'], ['center', 'Center'], ['right', 'Right']])}</select></div>`, 'box,line,ray,hline,hray,vline')}
      </div>
      <div class="modal-body drawing-panel" data-panel="coordinates" hidden><p class="editor-help">Bar index follows loaded candles; point timestamp is saved.</p><div id="drawing-points"></div></div>
      <div class="modal-body drawing-panel" data-panel="visibility" hidden>${visRows}</div>
      <p id="drawing-settings-error" role="alert"></p>
      <div class="modal-footer">
        <button type="button" id="drawing-template" class="tv-template-trigger" aria-haspopup="menu" aria-expanded="false" aria-label="Drawing template"><span>Template</span><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg></button>
        <button type="button" id="drawing-cancel" class="btn-secondary">Cancel</button>
        <button type="button" id="drawing-apply" class="btn-primary">OK</button>
      </div>
    </div>`;

    document.body.appendChild(this.root);
    if (typeof TerminalLanguage !== 'undefined') TerminalLanguage.markup(this.root);
    for (const spec of DrawingSettings.STROKE_SPECS) {
      const btns = [...(this.root.querySelectorAll?.(`[data-pill="${spec.id}"]`) || [])];
      if (!btns.length) { const b = this.root.querySelector(`[data-pill="${spec.id}"]`); if (b) btns.push(b); }
      this.pills.set(spec.id, { btn: btns[0], btns, spec });
      for (const btn of btns) {
        btn.addEventListener('click', e => {
          e.stopPropagation();
          this.togglePopover(btn, spec);
        });
      }
    }
    this.bindEvents();
  }

  bindEvents() {
    this.root.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => this.tab(button.dataset.tab)));
    this.root.querySelectorAll('[data-field]').forEach(input => input.addEventListener('input', () => this.preview()));
    this.root.querySelectorAll('[data-mirror]').forEach(input => input.addEventListener('input', () => {
      this.root.querySelector(`[data-field="${input.dataset.mirror}"]`).value = input.value;
      this.preview();
    }));
    this.root.querySelectorAll('[data-toggle]').forEach(button => button.addEventListener('click', () => {
      const next = !this.value(button.dataset.toggle);
      this.assign(button.dataset.toggle, next);
      button.setAttribute('aria-pressed', String(next));
      this.preview();
    }));
    this.root.querySelector('#drawing-text').addEventListener('input', () => this.preview());
    this.root.querySelector('#drawing-levels')?.addEventListener('input', () => this.preview());
    this.root.querySelector('#drawing-cancel').addEventListener('click', () => this.cancel());
    this.root.querySelector('.modal-close').addEventListener('click', () => this.dismiss());
    this.root.addEventListener('click', event => {
      if (this.popover && !this.popover.contains(event.target) && !event.target.closest('.tv-pill-btn')) this.closePopover();
      if (event.target === this.root) this.dismiss();
    });
    this.root.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (this.popover) {
          if (typeof ColorPicker === 'undefined' || !ColorPicker.closeActiveSub(this.popover)) this.closePopover();
          return;
        }
        if (!this.root.querySelector('#drawing-title-input').hidden) { this.finishRename(false); return; }
        this.dismiss();
      }
      if (event.key === 'Tab') {
        const items = [...this.root.querySelectorAll('input,button,select,textarea')].filter(el => el.getClientRects().length && !el.disabled);
        if (!items.length) return;
        if (!event.shiftKey && document.activeElement === items.at(-1)) { event.preventDefault(); items[0].focus(); }
        else if (event.shiftKey && document.activeElement === items[0]) { event.preventDefault(); items.at(-1).focus(); }
      }
    });
    this.root.querySelector('#drawing-apply').addEventListener('click', () => {
      this.commitAndHide();
    });

    const renameBtn = this.root.querySelector('#drawing-rename'), titleInput = this.root.querySelector('#drawing-title-input');
    renameBtn.addEventListener('click', () => {
      this.root.querySelector('#drawing-settings-title').hidden = true;
      renameBtn.hidden = true;
      titleInput.value = this.draft.title || '';
      titleInput.placeholder = DrawingModel.names[this.draft.type] || this.draft.type;
      titleInput.hidden = false;
      titleInput.focus();
      titleInput.select();
    });
    titleInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); this.finishRename(true); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); this.finishRename(false); }
    });
    titleInput.addEventListener('blur', () => { if (!titleInput.hidden) this.finishRename(true); });

    this.root.querySelector('#drawing-template').addEventListener('click', event => {
      event.stopPropagation();
      this.openTemplateMenu(event.currentTarget, { drawing: this.draft, direct: false });
    });
  }

  templateMenuOptions(drawing, direct = false) {
    if (typeof TemplateMenu === 'undefined' || !drawing) return null;
    const applyStyle = (style, isDefault = false) => {
      const target = direct ? drawing : this.draft;
      const next = TemplateMenu.applyDrawingStyle(DrawingModel, target, style, isDefault);
      if (direct) {
        this.editor.commit(next);
      } else {
        this.draft = next;
        this.fill();
        if (this._isMobile()) this.editor.commit(structuredClone(this.draft));
        else this.editor.preview(this.draft);
      }
    };
    return {
      saveLabel: 'Save as…',
      defaultLabel: 'Apply default',
      getItems: () => typeof TemplateMenu.listDrawingMenuItems === 'function'
        ? TemplateMenu.listDrawingMenuItems(Workspace, drawing.type)
        : TemplateMenu.listDrawingTemplates(Workspace, drawing.type),
      onSaveAs: () => {
        if (!direct) {
          try { this.read(); } catch (error) { this.error(error.message); return; }
        }
        const source = direct ? drawing : this.draft;
        TemplateMenu.openSaveDialog({
          title: `Save ${DrawingModel.names[source.type] || source.type} template`,
          opener: direct ? null : this.root.querySelector('#drawing-template'),
          onSave: name => TemplateMenu.saveDrawingTemplate(Workspace, source.type, name, source)
        });
      },
      onDefault: () => {
        if (typeof DrawingModel.resetStyle === 'function') DrawingModel.resetStyle(drawing.type, drawing.side);
        const base = typeof DrawingModel.factoryDefaults === 'function' ? DrawingModel.factoryDefaults(drawing.type) : DrawingModel.defaults(drawing.type);
        if (drawing.type === 'position' && drawing.side) base.side = drawing.side;
        applyStyle(base, true);
        if (direct && typeof DrawingModel.resetStyle === 'function') DrawingModel.resetStyle(drawing.type, drawing.side);
      },
      onApply: item => applyStyle(item.data, false),
      onDelete: item => TemplateMenu.deleteDrawingTemplate(Workspace, drawing.type, item.name)
    };
  }

  openTemplateMenu(anchor, { drawing = this.draft, direct = false, prefer = 'above' } = {}) {
    const opts = this.templateMenuOptions(drawing, direct);
    if (opts) TemplateMenu.openPopup({ anchor, prefer, ...opts });
  }

  finishRename(apply) {
    const titleEl = this.root.querySelector('#drawing-settings-title'), renameBtn = this.root.querySelector('#drawing-rename'), input = this.root.querySelector('#drawing-title-input');
    if (input.hidden) return;
    if (apply) {
      this.draft.title = input.value.trim();
      titleEl.textContent = this.draft.title || (this.draft.type === 'position' ? (this.draft.side === 'short' ? 'Short Position' : 'Long Position') : DrawingModel.names[this.draft.type]) || this.draft.type;
      this.preview();
    }
    input.hidden = true;
    titleEl.hidden = false;
    renameBtn.hidden = false;
  }

  tabsFor(type) {
    if (type === 'text') return ['text', 'coordinates', 'visibility'];
    if (type === 'brush') return ['style', 'visibility'];
    if (['box', 'line', 'ray', 'hline', 'hray', 'vline'].includes(type)) return ['style', 'text', 'coordinates', 'visibility'];
    return ['style', 'coordinates', 'visibility'];
  }

  value(path) { return path.split('.').reduce((value, key) => value?.[key], this.draft); }
  assign(path, value) { const keys = path.split('.'); let target = this.draft; for (const key of keys.slice(0, -1)) target = target[key]; target[keys.at(-1)] = value; }

  resolvedSpecStyle(spec) {
    const rawColor = this.value(spec.colorPath);
    const rawOpacity = spec.opacityPath ? Number(this.value(spec.opacityPath) ?? 100) : 100;
    if (this._isMobile() && this.chart && this.draft && typeof DrawingModel.resolveStroke === 'function') {
      const res = DrawingModel.resolveStroke(this.chart, this.draft);
      if (spec.colorPath === 'borderColor') return { color: DrawingModel.hex(res.borderColor || rawColor), opacity: rawOpacity };
      if (spec.colorPath === 'fillColor') return { color: DrawingModel.hex(res.fillColor || rawColor), opacity: spec.opacityPath ? Number(res.fillOpacity ?? rawOpacity) : rawOpacity };
      if (spec.colorPath === 'textStyle.color') return { color: DrawingModel.hex(res.textColor || rawColor), opacity: rawOpacity };
    }
    return { color: DrawingModel.hex(rawColor), opacity: rawOpacity };
  }

  syncPill(pillEntry) {
    const { btn, btns, spec } = pillEntry;
    const { color, opacity } = this.resolvedSpecStyle(spec);
    for (const b of (btns || [btn]).filter(Boolean)) {
      b.querySelector('.tv-swatch-fill').style.background = DrawingModel.rgba(color, opacity);
      const line = b.querySelector('.tv-stroke-preview line');
      if (line) {
        const width = Math.max(1, Math.min(5, Number(this.value(spec.widthPath) || 1)));
        const style = this.value(spec.stylePath) || 'solid';
        line.setAttribute('stroke-width', String(width));
        line.setAttribute('stroke-dasharray', style === 'dashed' ? '5 4' : style === 'dotted' ? '1.5 3.5' : '100 0');
      }
    }
  }

  togglePopover(button, spec) {
    if (this.popover && this.popoverTarget === button) { this.closePopover(); return; }
    this.closePopover();
    this.popoverTarget = button;
    button.classList.add('active');
    const pop = document.createElement('div');
    pop.className = 'tv-style-popover';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', (spec.label || 'Style') + ' options');

    const initResolved = this.resolvedSpecStyle(spec);
    const currentHex = initResolved.color.toLowerCase();
    const setColor = hex => {
      this.assign(spec.colorPath, hex);
      if (spec.syncColor) {
        this.draft.color = hex;
        this.draft.borderEnabled = true;
        const borderCb = this.root.querySelector('#drawing-border-enabled');
        if (borderCb) borderCb.checked = true;
      }
      this.syncPill(this.pills.get(spec.id));
      this.preview();
    };
    if (typeof ColorPicker !== 'undefined') {
      ColorPicker.mount(pop, {
        value: currentHex,
        opacity: spec.opacityPath ? initResolved.opacity : 100,
        showOpacity: Boolean(spec.opacityPath),
        onColor: hex => setColor(hex),
        onOpacity: op => {
          this.assign(spec.opacityPath, op);
          this.syncPill(this.pills.get(spec.id));
          this.preview();
        }
      });
    } else {
      const grid = document.createElement('div');
      grid.className = 'tv-palette-grid';
      for (const c of DrawingSettings.PALETTE) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'tv-palette-swatch';
        sw.style.background = c;
        sw.setAttribute('aria-label', c);
        if (c === currentHex) sw.classList.add('selected');
        sw.onclick = () => {
          setColor(c);
          grid.querySelectorAll('.selected').forEach(x => x.classList.remove('selected'));
          sw.classList.add('selected');
        };
        grid.appendChild(sw);
      }
      pop.appendChild(grid);
    }

    if (spec.widthPath) {
      const row = document.createElement('div');
      row.className = 'tv-pop-row';
      const lbl = document.createElement('span');
      lbl.textContent = 'Thickness';
      const seg = document.createElement('div');
      seg.className = 'tv-seg-group';
      const curW = Number(this.value(spec.widthPath) || 1);
      for (const w of [1, 2, 3, 4, 5]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(w === curW));
        b.setAttribute('aria-label', w + 'px');
        b.innerHTML = `<svg viewBox="0 0 22 12" aria-hidden="true"><line x1="2" y1="6" x2="20" y2="6" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/></svg>`;
        b.onclick = () => {
          this.assign(spec.widthPath, w);
          seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          this.syncPill(this.pills.get(spec.id));
          this.preview();
        };
        seg.appendChild(b);
      }
      row.append(lbl, seg);
      pop.appendChild(row);
    }

    if (spec.stylePath) {
      const row = document.createElement('div');
      row.className = 'tv-pop-row';
      const lbl = document.createElement('span');
      lbl.textContent = 'Line style';
      const seg = document.createElement('div');
      seg.className = 'tv-seg-group';
      const curS = this.value(spec.stylePath) || 'solid';
      for (const [val, title, dash] of [['solid', 'Solid', 'none'], ['dashed', 'Dashed', '4 3'], ['dotted', 'Dotted', '1.5 2.5']]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-pressed', String(val === curS));
        b.setAttribute('aria-label', title);
        b.innerHTML = `<svg viewBox="0 0 28 12" aria-hidden="true"><line x1="2" y1="6" x2="26" y2="6" stroke="currentColor" stroke-width="2" stroke-dasharray="${dash}" stroke-linecap="round"/></svg>`;
        b.onclick = () => {
          this.assign(spec.stylePath, val);
          seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
          this.syncPill(this.pills.get(spec.id));
          this.preview();
        };
        seg.appendChild(b);
      }
      row.append(lbl, seg);
      pop.appendChild(row);
    }

    TerminalSettingsPanels.dismissMenus();
    this.root.appendChild(pop);
    this.popover = pop;
    const rect = button.getBoundingClientRect();
    const popW = pop.offsetWidth || 244, popH = pop.offsetHeight || 260;
    const left = Math.max(8, Math.min(window.innerWidth - popW - 8, rect.left));
    const top = rect.bottom + 6 + popH <= window.innerHeight - 8 ? rect.bottom + 6 : Math.max(8, rect.top - popH - 6);
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }

  closePopover() {
    const pop=this.popover;
    if(pop){if(document.body.classList.contains('reduce-motion')||!pop.animate)pop.remove();else{pop.inert=true;pop.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -4px'}],{duration:140,easing:'ease-out'}).finished.then(()=>pop.remove(),()=>pop.remove());}}
    this.popover = null;
    this.popoverTarget?.classList.remove('active');
    this.popoverTarget = null;
  }

  open(chart, drawing, tab = 'style', opts = {}) {
    TerminalSettingsPanels.open(this,()=>{if(this.root.classList.contains('show'))this.dismiss();});
    this.closePopover();
    this.chart = chart;
    this._isNew = Boolean(opts?.isNew);
    this._drawingId = drawing?.id || null;
    this.draft = structuredClone(DrawingModel.normalize(drawing));
    this._initialOriginal = structuredClone(this.draft);
    this.error('');
    this.root.querySelector('#drawing-title-input').hidden = true;
    this.root.querySelector('#drawing-settings-title').hidden = false;
    this.root.querySelector('#drawing-rename').hidden = false;
    const strokeLabels = { box: 'Border', measure: 'Border', line: 'Line', ray: 'Line', hline: 'Line', hray: 'Line', vline: 'Line', curve: 'Line', fib: 'Levels line', position: 'Entry line', brush: 'Line' };
    const titleLabel = this.draft.title || (drawing.type === 'position' ? (this.draft.side === 'short' ? 'Short Position' : 'Long Position') : DrawingModel.names[drawing.type]) || drawing.type;
    this.root.querySelector('#drawing-settings-title').textContent = typeof ui === 'function' ? ui(titleLabel) : titleLabel;
    const strokeText = strokeLabels[drawing.type] || 'Border / Line';
    this.root.querySelector('#drawing-stroke-label').textContent = typeof ui === 'function' ? ui(strokeText) : strokeText;
    const borderCb = this.root.querySelector('#drawing-border-enabled');
    if (borderCb) borderCb.hidden = !['box', 'measure'].includes(drawing.type);

    const allowedTabs = this.tabsFor(drawing.type);
    this.root.querySelectorAll('[data-tab]').forEach(btn => { btn.hidden = !allowedTabs.includes(btn.dataset.tab); });
    this.root.querySelectorAll('[data-types]').forEach(el => { el.hidden = !el.dataset.types.split(',').includes(drawing.type); });

    const points = this.root.querySelector('#drawing-points');
    points.replaceChildren();
    const pointKeys = (drawing.type === 'position' || drawing.type === 'curve') && this.draft.p3 ? ['p1', 'p2', 'p3'] : drawing.p2 ? ['p1', 'p2'] : ['p1'];
    const pointLabels = drawing.type === 'position'
      ? { p1: '#1 Entry (price, bar)', p2: '#2 Target (price, bar)', p3: '#3 Stop (price, bar)' }
      : drawing.type === 'curve' ? { p1: '#1 Start (price, bar)', p2: '#2 End (price, bar)', p3: '#3 Midpoint (price, bar)' }
      : drawing.type === 'hline' ? { p1: '#1 (price)' }
      : drawing.type === 'vline' ? { p1: '#1 (bar)' }
      : { p1: '#1 (price, bar)', p2: '#2 (price, bar)' };
    for (const key of pointKeys) {
      const row = document.createElement('div');
      row.className = 'coordinate-row' + (drawing.type === 'hline' || drawing.type === 'vline' ? ' coordinate-single' : '');
      const label = document.createElement('label');
      label.textContent = pointLabels[key] || key;
      const price = document.createElement('input');
      price.type = 'number'; price.step = 'any'; price.dataset.point = key; price.dataset.coordinate = 'price';
      price.setAttribute('aria-label', key + ' price');
      const bar = document.createElement('input');
      bar.type = 'number'; bar.step = '1'; bar.dataset.point = key; bar.dataset.coordinate = 'bar';
      bar.setAttribute('aria-label', key + ' bar');
      if (drawing.type === 'hline') bar.hidden = true;
      if (drawing.type === 'vline') price.hidden = true;
      row.append(label, price, bar);
      points.appendChild(row);
      price.addEventListener('input', () => this.preview());
      bar.addEventListener('input', () => this.preview());
    }

    const startTab = allowedTabs.includes(tab) ? tab : allowedTabs[0];
    this.fill();
    this.templates();
    this.tab(startTab);
    this.root.hidden = false;
    this.root.inert = false;
    this.root.classList.remove('surface-closing');
    this.root.classList.add('show');
    if (this._isMobile() && startTab === 'text') {
      const textInput = this.root.querySelector('#drawing-text');
      if (textInput) {
        textInput.focus?.({ preventScroll: true });
        if (this._isNew || textInput.value === 'Text') textInput.select?.();
      } else {
        this.root.querySelector(`[data-tab="${startTab}"]`)?.focus();
      }
    } else {
      this.root.querySelector(`[data-tab="${startTab}"]`)?.focus();
    }
  }

  fill() {
    this.root.querySelectorAll('[data-field]').forEach(input => {
      const value = this.value(input.dataset.field);
      if (input.type === 'checkbox') input.checked = !!value;
      else {
        if (input.tagName === 'SELECT' && value !== undefined && ![...input.options].some(o => o.value === String(value))) {
          input.add(new Option(String(value), String(value)));
        }
        input.value = value ?? '';
      }
    });
    this.root.querySelectorAll('[data-toggle]').forEach(btn => btn.setAttribute('aria-pressed', String(!!this.value(btn.dataset.toggle))));
    for (const pill of this.pills.values()) this.syncPill(pill);
    if (this.draft.type === 'text' && this.draft.anchored && (!Number.isFinite(this.draft.anchorX) || !Number.isFinite(this.draft.anchorY))) {
      const g = DrawingModel.geometry(this.chart, { ...this.draft, anchored: false });
      if (g) { this.draft.anchorX = g.a.x; this.draft.anchorY = g.a.y; }
    }
    this.root.querySelectorAll('[data-mirror]').forEach(input => input.value = this.value(input.dataset.mirror));
    this.root.querySelector('#drawing-text').value = this.draft.text || '';
    const legacyLevels = this.root.querySelector('#drawing-levels');
    if (legacyLevels) legacyLevels.value = (this.draft.levels || []).join(', ');
    const fibGrid = this.root.querySelector('#drawing-fib-levels');
    if (fibGrid && this.draft.type === 'fib') {
      fibGrid.replaceChildren();
      const levels = this.draft.fibLevels || DrawingModel.defaults('fib').fibLevels;
      this.draft.fibLevels = levels;
      const openColorPop = (btn, initialHex, initialOp, showOp, onPick, onOp) => {
        if (this.popover && this.popoverTarget === btn) { this.closePopover(); return; }
        this.closePopover();
        this.popoverTarget = btn;
        btn.classList.add('active');
        const pop = document.createElement('div');
        pop.className = 'tv-style-popover';
        pop.setAttribute('role', 'dialog');
        if (typeof ColorPicker !== 'undefined') {
          let curHex = DrawingModel.hex(initialHex || '#787b86').toLowerCase();
          let curOp = Number(initialOp ?? 100);
          ColorPicker.mount(pop, {
            value: curHex,
            opacity: curOp,
            showOpacity: Boolean(showOp),
            onColor: hex => {
              curHex = hex;
              btn.querySelector('.tv-swatch-fill').style.background = showOp ? DrawingModel.rgba(curHex, curOp) : curHex;
              onPick(hex);
              this.preview();
            },
            onOpacity: op => {
              curOp = op;
              btn.querySelector('.tv-swatch-fill').style.background = DrawingModel.rgba(curHex, curOp);
              onOp?.(op);
              this.preview();
            }
          });
        }
        this.root.appendChild(pop);
        this.popover = pop;
        const r = btn.getBoundingClientRect(), pw = pop.offsetWidth || 236, ph = pop.offsetHeight || 240;
        pop.style.left = Math.max(8, Math.min(window.innerWidth - pw - 8, r.left)) + 'px';
        pop.style.top = (r.bottom + 6 + ph <= window.innerHeight - 8 ? r.bottom + 6 : Math.max(8, r.top - ph - 6)) + 'px';
      };
      levels.forEach(lv => {
        const cell = document.createElement('div');
        cell.className = 'fib-level-item';
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.checked = lv.visible !== false;
        cb.onchange = () => { lv.visible = cb.checked; this.preview(); };
        const num = document.createElement('input');
        num.type = 'number'; num.step = 'any'; num.value = String(lv.coeff ?? 0);
        num.oninput = () => { const v = Number(num.value); if (Number.isFinite(v)) { lv.coeff = v; this.preview(); } };
        const colBtn = document.createElement('button');
        colBtn.type = 'button'; colBtn.className = 'tv-pill-btn tv-pill-color';
        colBtn.setAttribute('aria-haspopup', 'dialog');
        colBtn.innerHTML = '<span class="tv-swatch"><span class="tv-swatch-fill"></span></span>';
        colBtn.querySelector('.tv-swatch-fill').style.background=DrawingModel.rgba(DrawingModel.hex(lv.color || '#787b86'), lv.opacity ?? 100);
        colBtn.onclick = e => { e.stopPropagation(); openColorPop(colBtn, lv.color, lv.opacity ?? 100, true, hex => { lv.color = hex; }, op => { lv.opacity = op; }); };
        cell.append(cb, num, colBtn);
        fibGrid.appendChild(cell);
      });
      const oneCb = this.root.querySelector('#drawing-fib-onecolor');
      const allBtn = this.root.querySelector('#drawing-fib-allcolor');
      if (oneCb && allBtn) {
        let allHex = '#787b86';
        allBtn.querySelector('.tv-swatch-fill').style.background = allHex;
        const applyAll = () => {
          if (!oneCb.checked) return;
          for (const lv of levels) lv.color = allHex;
          fibGrid.querySelectorAll('.tv-swatch-fill').forEach((s, idx) => { s.style.background = DrawingModel.rgba(allHex, levels[idx]?.opacity ?? 100); });
          this.preview();
        };
        oneCb.onchange = applyAll;
        allBtn.onclick = e => {
          e.stopPropagation();
          openColorPop(allBtn, allHex, 100, false, hex => { allHex = hex; oneCb.checked = true; applyAll(); });
        };
      }
    }
    this.root.querySelectorAll('[data-point]').forEach(input => {
      const point = this.draft[input.dataset.point];
      if (!point) return;
      input.value = input.dataset.coordinate === 'price' ? point.price : Number(DrawingModel.logicalIndex(this.chart, point.time)?.toFixed(3));
      input.dataset.original = input.value;
    });
  }

  read() {
    this.root.querySelectorAll('[data-field]').forEach(input => {
      if (input.closest('[data-types]')?.hidden) return;
      const isNum = input.type === 'number' || input.type === 'range' || input.dataset.field === 'textStyle.size' || input.dataset.field === 'labelFontSize';
      const isBool = input.dataset.field === 'coeffsAsPercents';
      const value = input.type === 'checkbox' ? input.checked : isBool ? input.value === 'true' : isNum ? Number(input.value) : input.value;
      if (isNum && (input.value === '' || !Number.isFinite(value))) throw new Error(typeof ui === 'function' ? ui('Value out of range.') : 'Value out of range.');
      if ((input.type === 'number' || input.type === 'range') && ((input.min !== '' && value < Number(input.min)) || (input.max !== '' && value > Number(input.max)))) throw new Error(typeof ui === 'function' ? ui('Value out of range.') : 'Value out of range.');
      this.assign(input.dataset.field, value);
    });
    for (const [name, rule] of Object.entries(this.draft.visibility)) if (rule.min > rule.max) throw new Error(`${name}: ${typeof ui === 'function' ? ui('minimum must be ≤ maximum.') : 'minimum must be ≤ maximum.'}`);
    this.draft.text = this.root.querySelector('#drawing-text').value;
    const legacyLevelsEl = this.root.querySelector('#drawing-levels');
    if (legacyLevelsEl) {
      const levels = legacyLevelsEl.value.split(',').map(value => Number(value.trim()));
      if (!levels.length || levels.length > 30 || levels.some(value => !Number.isFinite(value))) throw new Error(typeof ui === 'function' ? ui('Invalid Fib levels.') : 'Invalid Fib levels.');
      this.draft.levels = levels;
    }
    const brushAnchor = this.draft.type === 'brush' ? { ...this.draft.p1 } : null;
    this.root.querySelectorAll('[data-point]').forEach(input => {
      if (input.hidden) return;
      const value = Number(input.value);
      if (!input.value || !Number.isFinite(value)) throw new Error(typeof ui === 'function' ? ui('Invalid coordinates.') : 'Invalid coordinates.');
      const point = this.draft[input.dataset.point];
      if (!point || input.value === input.dataset.original) return;
      if (input.dataset.coordinate === 'price') point.price = value;
      else {
        const time = DrawingModel.timeAt(this.chart, value);
        if (time === null || time <= 0) throw new Error(typeof ui === 'function' ? ui('Invalid bar index.') : 'Invalid bar index.');
        point.time = time;
      }
    });
    if (brushAnchor && this.draft.points) {
      const delta = DrawingModel.logicalIndex(this.chart, this.draft.p1.time) - DrawingModel.logicalIndex(this.chart, brushAnchor.time),
        price = this.draft.p1.price - brushAnchor.price;
      this.draft.points = this.draft.points.map(p => ({ time: DrawingModel.timeAt(this.chart, DrawingModel.logicalIndex(this.chart, p.time) + delta, true), price: p.price + price }));
    }
    if (this.draft.type === 'text' && this.draft.anchored && (!Number.isFinite(this.draft.anchorX) || !Number.isFinite(this.draft.anchorY))) {
      const g = DrawingModel.geometry(this.chart, { ...this.draft, anchored: false });
      if (g) { this.draft.anchorX = g.a.x; this.draft.anchorY = g.a.y; }
    }
    this.root.querySelectorAll('[data-mirror]').forEach(input => input.value = this.value(input.dataset.mirror));
  }

  _isMobile() { return Boolean(typeof window !== 'undefined' && window.QT_IOS_MOBILE); }
  commitAndHide() {
    try {
      this.read();
      this._isNew = false;
      this._drawingId = null;
      this._initialOriginal = null;
      this.editor.commit(this.draft);
      this.hide();
      return true;
    } catch (error) {
      this.error(error.message);
      return false;
    }
  }
  dismiss() {
    if (!this._isMobile()) { this.cancel(); return; }
    if (!this.commitAndHide()) this.cancel();
  }
  preview() {
    try {
      this.read();
      this.error('');
      if (this._isMobile()) this.editor.commit(structuredClone(this.draft));
      else this.editor.preview(this.draft);
    } catch (error) {
      this.error(error.message);
    }
  }
  templates() {
    if (typeof TemplateMenu !== 'undefined') TemplateMenu.closePopup();
    const trigger = this.root.querySelector('#drawing-template');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }
  tab(name) {
    TerminalSettingsPanels.dismissMenus();
    this.closePopover();
    this.root.querySelectorAll('[data-tab]').forEach(button => {
      const selected = button.dataset.tab === name;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
    });
    this.root.querySelectorAll('[data-panel]').forEach(panel => panel.hidden = panel.dataset.panel !== name);
    const panel=this.root.querySelector(`[data-panel="${name}"]`);
    this.panelAnimation?.cancel();
    if(panel&&!document.body.classList.contains('reduce-motion'))this.panelAnimation=panel.animate([{opacity:.3,translate:'0 8px'},{opacity:1,translate:'0 0'}],{duration:220,easing:'cubic-bezier(.23,1,.32,1)'});
  }
  error(message) { this.root.querySelector('#drawing-settings-error').textContent = message; }
  hide() {
    TerminalSettingsPanels.dismissMenus();
    if (typeof TemplateMenu !== 'undefined') TemplateMenu.closePopup();
    this.closePopover();
    this.finishRename(false);
    this.root.classList.remove('show');
    this.editor.preview(null);
    this.editor.toolbar.querySelector('[data-action="settings"]')?.focus();
  }
  cancel() {
    const shouldRemoveNew = this._isNew && this.chart && this._drawingId;
    const chart = this.chart;
    const id = this._drawingId;
    const initialOriginal = this._initialOriginal;
    this._isNew = false;
    this._drawingId = null;
    this._initialOriginal = null;
    this.hide();
    if (shouldRemoveNew) {
      chart.drawings = chart.drawings.filter(d => d.id !== id);
      this.editor.manager?.saveDrawings?.(chart);
      if (this.editor.selection?.id === id) this.editor.clear();
      else chart.renderDrawings?.();
    } else if (this._isMobile() && initialOriginal) {
      this.editor.commit(structuredClone(initialOriginal), { rememberStyle: false });
    }
  }
}


class DrawingEditor {
  static tbSvg(d, fill = false) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${fill ? `<path d="${d}" fill="currentColor" stroke="none"/>` : `<path d="${d}"/>`}</svg>`;
  }

  constructor(manager) {
    this.manager=manager;
    this.tbPopover=null;
    this.tbPopoverKey=null;
    this.manualPos=typeof Workspace!=='undefined'?Workspace.read('terminal_drawing_toolbar_pos_v1',null):null;
    this.toolbar=document.createElement('div');this.toolbar.className='drawing-toolbar';this.toolbar.hidden=true;this.toolbar.setAttribute('role','toolbar');this.toolbar.setAttribute('aria-label','Drawing toolbar');
    this.toolbar.innerHTML=`<button type="button" class="drawing-grip" title="Drag toolbar (double-click to reset)" aria-label="Drag drawing toolbar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="7" r="1.2" fill="currentColor"/><circle cx="15" cy="7" r="1.2" fill="currentColor"/><circle cx="9" cy="12" r="1.2" fill="currentColor"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/><circle cx="9" cy="17" r="1.2" fill="currentColor"/><circle cx="15" cy="17" r="1.2" fill="currentColor"/></svg></button>`
      + `<button type="button" class="tv-tb-btn" data-action="template" title="Templates" aria-label="Drawing templates">${DrawingEditor.tbSvg('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 13.5v7M13.5 17h7')}</button>`
      + `<button type="button" class="tv-tb-btn tv-tb-color" data-tb-pop="borderColor" title="Line / Border color" aria-label="Drawing border color">${DrawingEditor.tbSvg('M16 4l4 4L9 19H5v-4L16 4zM13.5 6.5l4 4')}<span class="tv-tb-swatch"><i data-swatch-bar="borderColor"></i></span></button>`
      + `<button type="button" class="tv-tb-btn tv-tb-color" data-tb-pop="fillColor" title="Background color" aria-label="Drawing fill color">${DrawingEditor.tbSvg('M12 4.5 5.5 11a1.8 1.8 0 0 0 0 2.6l3.4 3.4a1.8 1.8 0 0 0 2.6 0L18 10.5 12 4.5zM9.5 7 12 3.5M6.2 17.5c0 .9-.7 1.7-1.5 1.7s-1.5-.8-1.5-1.7c0-.9 1.5-2.6 1.5-2.6s1.5 1.7 1.5 2.6z')}<span class="tv-tb-swatch"><i data-swatch-bar="fillColor"></i></span></button>`
      + `<button type="button" class="tv-tb-btn tv-tb-color" data-tb-pop="textColor" title="Text color & style" aria-label="Drawing text style">${DrawingEditor.tbSvg('M5.2 4.5h13.6v2.5h-1.6V5.8h-4.4v12.4h2v1.4H9.2v-1.4h2V5.8H6.8V7H5.2z')}<span class="tv-tb-swatch"><i data-swatch-bar="textColor"></i></span></button>`
      + `<button type="button" class="tv-tb-btn tv-tb-wide" data-tb-pop="width" title="Line thickness" aria-label="Drawing line width"><svg class="tv-tb-line-preview" viewBox="0 0 20 12" aria-hidden="true"><line data-width-line x1="1" y1="6" x2="19" y2="6" stroke="currentColor" stroke-width="1" stroke-linecap="round"/></svg><span data-width-label>1px</span></button>`
      + `<button type="button" class="tv-tb-btn tv-tb-line" data-tb-pop="lineStyle" title="Line style" aria-label="Drawing line style"><svg class="tv-tb-style-preview" viewBox="0 0 24 12" aria-hidden="true"><line data-style-line x1="2" y1="6" x2="22" y2="6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg></button>`
      + `<button type="button" class="tv-tb-btn" data-action="angle" title="45° angle lock" aria-label="45 degree angle lock" aria-pressed="false" hidden>${DrawingEditor.tbSvg('M5 19h14M5 19 17 7M12.5 19a7.5 7.5 0 0 0-2.2-5.3')}</button>`
      + `<button type="button" class="tv-tb-btn" data-action="settings" title="Settings" aria-label="Drawing settings">${DrawingEditor.tbSvg('M12 3.2 19.6 7.6v8.8L12 20.8l-7.6-4.4V7.6zM12 14.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6z')}</button>`
      + `<button type="button" class="tv-tb-btn" data-action="alert" title="Add alert" aria-label="Add alert on drawing">${DrawingEditor.tbSvg('M11.5 9.8v2.7l1.8 1M6.3 6 4.2 8M16.7 6l2.1 2M18 15v5M15.5 17.5h5M17.2 12a5.8 5.8 0 1 0-5.7 6.3')}</button>`
      + `<button type="button" class="tv-tb-btn" data-action="lock" title="Lock / Unlock" aria-label="Lock drawing"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="10.5" width="12" height="9" rx="1.8"/><path d="M12 14.5v1.5"/><path data-lock-shackle d="M8.5 10.5V7.2a3.5 3.5 0 0 1 6.7-1.4"/></svg></button>`
      + `<button type="button" class="tv-tb-btn" data-action="anchor" title="Anchor" aria-label="Anchor text" hidden>${DrawingEditor.tbSvg('M12 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm0 0v14m-7-5a7 7 0 0 0 14 0m-14 0H3m16 0h2M8.5 10h7')}</button>`
      + `<button type="button" class="tv-tb-btn" data-action="delete" title="Remove" aria-label="Remove drawing">${DrawingEditor.tbSvg('M5 6.5h14M9.5 6.5V4.5h5v2M7.5 6.5l.8 12a1 1 0 0 0 1 .9h5.4a1 1 0 0 0 1-.9l.8-12')}</button>`
      + `<button type="button" class="tv-tb-btn" data-action="more" title="More" aria-label="More drawing actions"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6.5" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="17.5" cy="12" r="1.4"/></svg></button>`
      + `<div class="drawing-more" hidden><button type="button" data-action="front">Bring to front</button><button type="button" data-action="back">Send to back</button><div class="chart-context-divider"></div><button type="button" data-action="duplicate">Clone</button><button type="button" data-action="copy">Copy</button><div class="chart-context-divider"></div><button type="button" data-action="hide">Hide</button><button type="button" data-action="template">Template…</button></div>`;
    document.body.appendChild(this.toolbar);
    this.settings=new DrawingSettings(this);
    this.bindToolbarGrip();
    this.toolbar.addEventListener('click',event=>{
      const popBtn=event.target.closest?.('[data-tb-pop]');
      if(popBtn&&this.drawing){
        event.stopPropagation();
        this.toolbar.querySelector('.drawing-more').hidden=true;
        this.toggleTbPopover(popBtn,popBtn.dataset.tbPop);
        return;
      }
      const action=event.target.closest?.('[data-action]')?.dataset.action;if(!action||!this.drawing)return;
      this.closeTbPopover();
      if(action==='settings'||action==='text')this.open(action==='text'?'text':'style');
      else if(action==='angle')this.manager.setAngleSnap?.(!this.manager.angleSnapEnabled);
      else if(action==='template'){
        const rawTrigger=event.target.closest?.('[data-action="template"]');
        const inMore=!!rawTrigger?.closest?.('.drawing-more');
        this.toolbar.querySelector('.drawing-more').hidden=true;
        const trigger=(inMore?this.toolbar.querySelector(':scope > [data-action="template"]'):rawTrigger)||this.toolbar;
        if(this.settings.openTemplateMenu)this.settings.openTemplateMenu(trigger,{drawing:this.drawing,direct:true,prefer:'below'});
        else this.open('style');
      }
      else if(action==='alert'){
        const d=this.drawing,c=this.selection.chart;
        const vpPoc=d.type==='volume_profile'&&typeof VolumeProfile!=='undefined'?VolumeProfile.compute(c,d)?.pocPrice:null;
        const price=Number.isFinite(vpPoc)?vpPoc:(d.type==='hline'||!d.p2?d.p1?.price:(d.p1.price+d.p2.price)/2);
        const tick=c.metadata?.tickSize;
        const rounded=Number.isFinite(tick)&&tick>0?Math.round(price/tick)*tick:price;
        if(this.onAlert)this.onAlert(c,rounded);
        else document.getElementById('btn-alert')?.click();
      }
      else if(action==='copy'){this.toolbar.querySelector('.drawing-more').hidden=true;this.onCopy?.(this.drawing);}
      else if(action==='hide'){this.toolbar.querySelector('.drawing-more').hidden=true;this.commit({...this.drawing,hidden:true},{rememberStyle:false});this.clear();}
      else if(action==='more'){
        const moreMenu=this.toolbar.querySelector('.drawing-more');
        moreMenu.hidden=!moreMenu.hidden;
        if(!moreMenu.hidden&&typeof window!=='undefined'&&window.QT_IOS_MOBILE){
          const bodyRect=document.body?.getBoundingClientRect?.()||{left:0,top:0,right:window.innerWidth,bottom:window.innerHeight};
          const tbRect=this.toolbar.getBoundingClientRect();
          moreMenu.style.right='0px';
          moreMenu.style.left='auto';
          const mRect=moreMenu.getBoundingClientRect();
          if(mRect.left<bodyRect.left+8){moreMenu.style.right='auto';moreMenu.style.left='0px';}
          const openUp=tbRect.bottom+(mRect.height||220)>bodyRect.bottom-96;
          moreMenu.style.top=openUp?'auto':'calc(100% + 6px)';
          moreMenu.style.bottom=openUp?'calc(100% + 6px)':'auto';
        }
      }
      else if(action==='delete')this.remove();
      else if(action==='lock')this.commit({...this.drawing,locked:!this.drawing.locked},{rememberStyle:false});
      else if(action==='anchor'){
        const d=structuredClone(this.drawing),c=this.selection.chart;
        if(!d.anchored){
          const g=DrawingModel.geometry(c,d);
          if(g){d.anchored=true;d.anchorX=g.a.x;d.anchorY=g.a.y;}
        }else{
          d.anchored=false;
          if(Number.isFinite(d.anchorX)&&Number.isFinite(d.anchorY)){
            const p=DrawingModel.fromPixel(c,d.anchorX,d.anchorY);
            if(p)d.p1=p;
          }
        }
        this.commit(d);
      }
      else if(action==='duplicate'){
        const draft=structuredClone(this.drawing);draft.id=crypto.randomUUID();draft.locked=false;
        const c=this.selection.chart;draft.p1.time=DrawingModel.timeAt(c,DrawingModel.logicalIndex(c,draft.p1.time)+2);
        if(draft.points){draft.points=draft.points.map(p=>({...p,time:DrawingModel.timeAt(c,DrawingModel.logicalIndex(c,p.time)+2,true)}));draft.p1={...draft.points[0]};}
        if(draft.p2)draft.p2.time=DrawingModel.timeAt(c,DrawingModel.logicalIndex(c,draft.p2.time)+2);
        if(draft.p3)draft.p3.time=DrawingModel.timeAt(c,DrawingModel.logicalIndex(c,draft.p3.time)+2);
        c.drawings.push(draft);this.manager.saveDrawings(c);this.select(c,draft);
      } else if(action==='front'||action==='back'){
        this.toolbar.querySelector('.drawing-more').hidden=true;
        const c=this.selection.chart,d=this.drawing;c.drawings=c.drawings.filter(item=>item.id!==d.id);action==='front'?c.drawings.push(d):c.drawings.unshift(d);this.manager.saveDrawings(c);c.renderDrawings();
      }
    });
    document.addEventListener('pointerdown',event=>{
      if(this.tbPopover&&!this.tbPopover.contains(event.target)&&!event.target.closest?.('[data-tb-pop]'))this.closeTbPopover();
    },true);
    document.addEventListener('keydown',event=>{
      if(event.target.closest?.('input,textarea,select,[contenteditable]')||document.querySelector?.('.tv-template-save-modal,.tv-template-menu'))return;
      if(event.key==='Escape'){if(this.tbPopover){if(typeof ColorPicker==='undefined'||!ColorPicker.closeActiveSub(this.tbPopover))this.closeTbPopover();return;}this.cancelDrag();this.clear();}
      if((event.key==='Delete'||event.key==='Backspace')&&this.drawing&&!this.settings?.root?.classList?.contains?.('show')){event.preventDefault();event.stopPropagation();this.remove();}
    },true);
    window.addEventListener('resize',()=>{this.closeTbPopover();this.placeToolbar();});
    window.addEventListener('blur',()=>{this.closeTbPopover();this.cancelDrag();});
    for(const type of ['keydown','keyup']){
      window.addEventListener(type,event=>{
        if(event.key!=='Shift'||(type==='keydown'&&event.repeat)||!this.drag?.lastPointer)return;
        if(this.drag.handle!=='body'&&((this.drag.original.type!=='line'&&this.drag.original.type!=='ray')||(this.drag.handle!=='p1'&&this.drag.handle!=='p2')))return;
        this.applyDrag({...this.drag.lastPointer,ctrlKey:event.ctrlKey,metaKey:event.metaKey,altKey:event.altKey,shiftKey:type==='keydown'||event.shiftKey});
      });
    }
  }
  bindToolbarGrip(){
    const grip=this.toolbar.querySelector('.drawing-grip');
    if(!grip?.addEventListener)return;
    if(grip.style)grip.style.touchAction='none';
    let drag=null;
    grip.addEventListener('dblclick',()=>{this.manualPos=null;if(typeof Workspace!=='undefined')Workspace.write('terminal_drawing_toolbar_pos_v1',null);this.placeToolbar();});
    grip.addEventListener('pointerdown',e=>{
      if(e.button!==0)return;
      e.preventDefault();e.stopPropagation();this.closeTbPopover();
      const rect=this.toolbar.getBoundingClientRect();
      drag={pointerId:e.pointerId,dx:e.clientX-rect.left,dy:e.clientY-rect.top};
      try{grip.setPointerCapture?.(e.pointerId);}catch{}
    });
    grip.addEventListener('pointermove',e=>{
      if(!drag||(e.pointerId!=null&&drag.pointerId!=null&&e.pointerId!==drag.pointerId))return;
      const isMobile=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
      const w=Math.min(this.toolbar.offsetWidth||420,window.innerWidth-16),h=this.toolbar.offsetHeight||38;
      const minLeft=isMobile?8:8;
      const hdrBottom=isMobile?(document.getElementById?.('tt-mobile-header')?.getBoundingClientRect?.().bottom||0):0;
      const minTop=isMobile?Math.max(46,Math.round(hdrBottom)+6):44;
      const dockTop=isMobile?(document.getElementById?.('tt-trade-dock')?.getBoundingClientRect?.().top||0):0;
      const maxTop=isMobile?Math.max(minTop,(dockTop>0?Math.round(dockTop)-h-8:window.innerHeight-h-108)):window.innerHeight-h-8;
      this.manualPos={left:Math.max(minLeft,Math.min(Math.max(minLeft,window.innerWidth-w-minLeft),e.clientX-drag.dx)),top:Math.max(minTop,Math.min(maxTop,e.clientY-drag.dy))};
      this.placeToolbar();
    });
    const end=e=>{
      if(!drag||(e?.pointerId!=null&&drag.pointerId!=null&&e.pointerId!==drag.pointerId))return;
      try{if(e?.pointerId!=null&&grip.hasPointerCapture?.(e.pointerId))grip.releasePointerCapture(e.pointerId);}catch{}
      drag=null;
      if(this.manualPos&&typeof Workspace!=='undefined')Workspace.write('terminal_drawing_toolbar_pos_v1',this.manualPos);
    };
    grip.addEventListener('pointerup',end);
    grip.addEventListener('pointercancel',end);
  }
  closeTbPopover(){
    if(this.tbPopover){if(typeof TerminalSurfaceMotion!=='undefined')TerminalSurfaceMotion.remove(this.tbPopover);else this.tbPopover.remove();}this.tbPopover=null;this.tbPopoverKey=null;
    this.toolbar.querySelectorAll?.('[data-tb-pop].active')?.forEach(b=>b.classList.remove('active'));
  }
  toggleTbPopover(anchor,key){
    const same=this.tbPopoverKey===key;
    this.closeTbPopover();
    if(same||!this.drawing)return;
    const d=DrawingModel.normalize(this.drawing);
    const pop=document.createElement('div');
    pop.className='tv-style-popover tv-tb-popover';
    pop.setAttribute('role','dialog');
    pop.setAttribute('aria-label',anchor.getAttribute('aria-label')||key);
    const commitPatch=patch=>{
      if(!this.drawing)return;
      const next=DrawingModel.normalize({...this.drawing,...patch,textStyle:{...d.textStyle,...(patch.textStyle||{})}});
      this.commit(next);
    };
    if(key==='width'){
      pop.classList.add('tv-tb-list-pop');
      for(const w of [1,2,3,4,5]){
        const b=document.createElement('button');b.type='button';b.className='tv-tb-list-item';
        b.setAttribute('aria-pressed',String(Number(d.width)===w));
        b.innerHTML=`<svg viewBox="0 0 54 12" aria-hidden="true"><line x1="2" y1="6" x2="52" y2="6" stroke="currentColor" stroke-width="${w}" stroke-linecap="round"/></svg><span>${w}px</span>`;
        b.onclick=()=>{commitPatch({width:w});this.closeTbPopover();};
        pop.appendChild(b);
      }
    }else if(key==='lineStyle'){
      pop.classList.add('tv-tb-list-pop');
      for(const [val,label,dash] of [['solid','Solid','none'],['dashed','Dashed','6,4'],['dotted','Dotted','2,3']]){
        const b=document.createElement('button');b.type='button';b.className='tv-tb-list-item';
        b.setAttribute('aria-pressed',String(d.lineStyle===val));
        b.innerHTML=`<svg viewBox="0 0 54 12" aria-hidden="true"><line x1="2" y1="6" x2="52" y2="6" stroke="currentColor" stroke-width="1.6" stroke-dasharray="${dash}" stroke-linecap="round"/></svg><span>${label}</span>`;
        b.onclick=()=>{commitPatch({lineStyle:val});this.closeTbPopover();};
        pop.appendChild(b);
      }
    }else{
      const isMobColor=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
      const resolved=(isMobColor&&typeof DrawingModel.resolveStroke==='function')?DrawingModel.resolveStroke(this.selection?.chart,d):null;
      const rawHex=key==='textColor'?(resolved?.textColor||d.textStyle?.color):(key==='fillColor'?(resolved?.fillColor||d.fillColor):(resolved?.borderColor||d.borderColor));
      const currentHex=DrawingModel.hex(rawHex).toLowerCase();
      const applyColor=hex=>{
        if(key==='borderColor'){
          const patch={borderColor:hex,color:hex,borderEnabled:true};
          if(d.type==='fib'&&Array.isArray(d.fibLevels))patch.fibLevels=d.fibLevels.map(l=>({...l,color:hex}));
          commitPatch(patch);
        }
        else if(key==='fillColor')commitPatch({fillColor:hex,fillEnabled:true});
        else commitPatch({textStyle:{color:hex}});
      };
      const hasOpacity=key==='borderColor'||key==='fillColor'||key==='textColor';
      const opKey=key==='borderColor'?'strokeOpacity':key==='fillColor'?'fillOpacity':'textOpacity';
      const curOp=key==='fillColor'?(resolved?.fillOpacity??d.fillOpacity??100):key==='textColor'?(d.textStyle?.opacity??100):(d[opKey]??100);
      if(typeof ColorPicker!=='undefined'){
        ColorPicker.mount(pop,{
          value:currentHex,
          opacity:hasOpacity?curOp:100,
          showOpacity:hasOpacity,
          onColor:hex=>applyColor(hex),
          onOpacity:op=>commitPatch(key==='textColor'?{textStyle:{opacity:op}}:{[opKey]:op})
        });
      }else{
        const palette=typeof DrawingSettings!=='undefined'&&DrawingSettings.PALETTE?DrawingSettings.PALETTE:['#ffffff','#e8e4dc','#c2baae','#787b86','#211f1d','#000000','#f23645','#ff9800','#089981','#2962ff'];
        const grid=document.createElement('div');grid.className='tv-palette-grid';
        for(const c of palette){
          const sw=document.createElement('button');sw.type='button';sw.className='tv-palette-swatch'+(c.toLowerCase()===currentHex?' selected':'');
          sw.style.backgroundColor=c;sw.setAttribute('aria-label',c);
          sw.onclick=()=>{applyColor(c);grid.querySelectorAll('.selected').forEach(x=>x.classList.remove('selected'));sw.classList.add('selected');};
          grid.appendChild(sw);
        }
        pop.appendChild(grid);
      }
      if(key==='borderColor'&&['box','measure'].includes(d.type)){
        const vis=document.createElement('label');vis.className='tv-tb-pop-check';
        const cb=document.createElement('input');cb.type='checkbox';cb.checked=d.borderEnabled!==false;
        cb.onchange=()=>commitPatch({borderEnabled:cb.checked});
        vis.append(cb,document.createTextNode('Border visible'));
        pop.appendChild(vis);
      }
      if(key==='fillColor'){
        const vis=document.createElement('label');vis.className='tv-tb-pop-check';
        const cb=document.createElement('input');cb.type='checkbox';cb.checked=d.fillEnabled!==false;
        cb.onchange=()=>commitPatch({fillEnabled:cb.checked});
        vis.append(cb,document.createTextNode('Background visible'));
        pop.appendChild(vis);
      }
      if(key==='textColor'){
        const bar=document.createElement('div');bar.className='tv-pop-row tv-tb-text-quick';
        const size=document.createElement('select');size.setAttribute('aria-label','Text size');
        for(const n of [10,12,14,16,18,20,24,28,32])size.add(new Option(String(n),String(n)));
        size.value=String(d.textStyle?.size||12);
        size.onchange=()=>commitPatch({textStyle:{size:Number(size.value)}});
        const mkFmt=(label,prop)=>{const b=document.createElement('button');b.type='button';b.className='tv-format-btn';b.innerHTML=prop==='bold'?'<strong>B</strong>':'<em>I</em>';b.setAttribute('aria-pressed',String(!!d.textStyle?.[prop]));b.setAttribute('aria-label',label);b.onclick=()=>{const cur=!!DrawingModel.normalize(this.drawing).textStyle?.[prop];b.setAttribute('aria-pressed',String(!cur));commitPatch({textStyle:{[prop]:!cur}});};return b;};
        const edit=document.createElement('button');edit.type='button';edit.className='tv-tb-edit-text';edit.textContent='Edit text…';
        edit.onclick=()=>{
          this.closeTbPopover();
          if(typeof window!=='undefined'&&window.QT_IOS_MOBILE&&this.drawing?.type==='text'&&!this.drawing.locked&&!this.manager?.drawingsLocked&&this.selection?.chart){
            this.editInline(this.selection.chart,this.drawing,false);
          }else{
            this.open('text');
          }
        };
        bar.append(size,mkFmt('Bold','bold'),mkFmt('Italic','italic'),edit);
        pop.appendChild(bar);
      }
    }
    document.body.appendChild(pop);
    anchor.classList.add('active');
    this.tbPopover=pop;this.tbPopoverKey=key;
    const isMobile=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    const bodyRect=isMobile?(document.body?.getBoundingClientRect?.()||{left:0,top:0,right:window.innerWidth,bottom:window.innerHeight,width:window.innerWidth,height:window.innerHeight}):{left:0,top:0,right:window.innerWidth,bottom:window.innerHeight,width:window.innerWidth,height:window.innerHeight};
    const rect=anchor.getBoundingClientRect(),popRect=pop.getBoundingClientRect();
    const popW=popRect.width||220,popH=popRect.height||220;
    const hdrBottom=isMobile?(document.getElementById?.('tt-mobile-header')?.getBoundingClientRect?.().bottom||bodyRect.top):bodyRect.top;
    const dockTop=isMobile?(document.getElementById?.('tt-trade-dock')?.getBoundingClientRect?.().top||0):0;
    const minLeft=bodyRect.left+8;
    const maxLeft=Math.max(minLeft,bodyRect.right-popW-8);
    const minTop=isMobile?Math.max(bodyRect.top+46,Math.round(hdrBottom)+6):8;
    const maxBottom=isMobile?(dockTop>0?Math.round(dockTop)-8:bodyRect.bottom-108):window.innerHeight-8;
    const left=Math.max(minLeft,Math.min(maxLeft,rect.left));
    const belowTop=rect.bottom+6;
    const top=belowTop+popH<=maxBottom?belowTop:Math.max(minTop,Math.min(maxBottom-popH,rect.top-popH-6));
    pop.style.left=left+'px';pop.style.top=top+'px';
  }
  get drawing(){return this.selection?.chart.drawings.find(d=>d.id===this.selection.id);}
  select(chart,drawing){this.closeTbPopover();this.multiSelection=null;this.selection={chart,id:drawing.id};this.toolbar.hidden=false;this.toolbar.querySelector('.drawing-more').hidden=true;this.updateToolbar();chart.renderDrawings();}
  updateToolbar(){
    if(!this.drawing)return this.clear();
    const d=DrawingModel.normalize(this.drawing);
    const isTextOnly=d.type==='text';
    const setHidden=(sel,hide)=>{const el=this.toolbar.querySelector(sel);if(el)el.hidden=hide;};
    setHidden('[data-tb-pop="borderColor"]',isTextOnly);
    setHidden('[data-tb-pop="fillColor"]',!['box','measure','brush','fib'].includes(d.type));
    setHidden('[data-tb-pop="textColor"]',!['box','line','ray','hline','hray','vline','text','position'].includes(d.type));
    setHidden('[data-tb-pop="width"]',isTextOnly);
    setHidden('[data-tb-pop="lineStyle"]',isTextOnly||d.type==='brush');
    setHidden('[data-action="angle"]',!(d.type==='line'||d.type==='ray'));
    const angleBtn=this.toolbar.querySelector('[data-action="angle"]');
    if(angleBtn){
      angleBtn.classList?.toggle('active',!!this.manager.angleSnapEnabled);
      angleBtn.setAttribute?.('aria-pressed',String(!!this.manager.angleSnapEnabled));
    }
    setHidden('[data-action="anchor"]',!isTextOnly);
    this.toolbar.querySelector('[data-action="anchor"]')?.classList?.toggle('active',!!d.anchored);
    const setSwatch=(key,val)=>{const el=this.toolbar.querySelector(`[data-swatch-bar="${key}"]`);if(el?.style)el.style.background=val;};
    const isMobSwatch=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    const resolved=(isMobSwatch&&typeof DrawingModel.resolveStroke==='function')?DrawingModel.resolveStroke(this.selection?.chart,d):null;
    const effBorder=resolved?.borderColor||d.borderColor;
    const effFill=resolved?.fillColor||d.fillColor;
    const effFillOp=resolved?.fillOpacity??d.fillOpacity??32;
    const effText=resolved?.textColor||d.textStyle?.color||'#ffffff';
    setSwatch('borderColor',d.borderEnabled===false?'transparent':DrawingModel.rgba(effBorder,d.strokeOpacity??100));
    setSwatch('fillColor',d.fillEnabled===false?'transparent':DrawingModel.rgba(effFill,effFillOp));
    setSwatch('textColor',DrawingModel.rgba(DrawingModel.hex(effText),d.textStyle?.opacity??100));
    const wLabel=this.toolbar.querySelector('[data-width-label]'),widthText=(d.width||1)+'px';
    if(wLabel&&wLabel.textContent!==widthText){wLabel.textContent=widthText;if(wLabel.animate&&!document.body.classList.contains('reduce-motion')){wLabel.getAnimations().forEach(a=>a.cancel());wLabel.animate([{opacity:.25,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:200,easing:'ease-out'});}}
    const wLine=this.toolbar.querySelector('[data-width-line]');wLine?.setAttribute?.('stroke-width',String(Math.max(1,Math.min(4,d.width||1))));
    const sLine=this.toolbar.querySelector('[data-style-line]');
    if(sLine?.setAttribute){
      const dash=d.lineStyle==='dashed'?'5,3':d.lineStyle==='dotted'?'2,2.5':'100,0';
      sLine.setAttribute('stroke-dasharray',dash);
    }
    const lockBtn=this.toolbar.querySelector('[data-action="lock"]');
    lockBtn.classList.toggle('active',!!d.locked);
    lockBtn.querySelector?.('[data-lock-shackle]')?.setAttribute?.('d',d.locked?'M8.5 10.5V7.2a3.5 3.5 0 0 1 7 0v3.3':'M8.5 10.5V7.2a3.5 3.5 0 0 1 6.7-1.4');
    this.placeToolbar();
  }
  placeToolbar(){
    if(!this.selection)return;
    const chart=this.selection.chart;
    const rect=chart.container.getBoundingClientRect();
    const isMobile=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    if(isMobile&&this.drag?.chart===chart&&this.drag.changed){
      this.toolbar.hidden=true;
      return;
    }
    const bodyRect=isMobile?(document.body?.getBoundingClientRect?.()||{left:0,top:0,right:window.innerWidth,bottom:window.innerHeight,width:window.innerWidth,height:window.innerHeight}):{left:0,top:0,right:window.innerWidth,bottom:window.innerHeight,width:window.innerWidth,height:window.innerHeight};
    const rawW=this.toolbar.offsetWidth||Math.min(420,(bodyRect.width||window.innerWidth)-24);
    const width=isMobile?Math.min(rawW,Math.max(120,(bodyRect.width||window.innerWidth)-16)):rawW;
    const height=this.toolbar.offsetHeight||38;
    const minLeft=isMobile?bodyRect.left+8:12;
    const maxLeft=Math.max(minLeft,(isMobile?bodyRect.right:window.innerWidth)-width-(isMobile?8:12));
    const hdrRect=isMobile?document.getElementById?.('tt-mobile-header')?.getBoundingClientRect?.():null;
    const dockRect=isMobile?document.getElementById?.('tt-trade-dock')?.getBoundingClientRect?.():null;
    const tabRect=isMobile?document.getElementById?.('tt-tabbar')?.getBoundingClientRect?.():null;
    const minTop=isMobile?Math.max(bodyRect.top+46,Math.round(rect.top)+8,hdrRect?.bottom?Math.round(hdrRect.bottom)+6:0):46;
    let maxTop=window.innerHeight-height-12;
    if(isMobile){
      const bottomLimit=Math.min(
        bodyRect.bottom-8,
        dockRect?.height?dockRect.top-8:bodyRect.bottom-108,
        tabRect?.height?tabRect.top-8:bodyRect.bottom-60,
        rect.bottom>0?rect.bottom-8:bodyRect.bottom-108
      );
      maxTop=Math.max(minTop,Math.round(bottomLimit)-height);
    }
    const left=(!isMobile&&this.manualPos)?this.manualPos.left:rect.left+rect.width/2-width/2;
    let top=(!isMobile&&this.manualPos)?this.manualPos.top:(isMobile?minTop:rect.top+75);
    if(isMobile&&maxTop>minTop+height+16){
      const dragFingerY=this.drag?.chart===chart
        ?(Number.isFinite(this.drag.lastPointer?.clientY)?this.drag.lastPointer.clientY:(rect.top+(this.drag.startY||0)))
        :null;
      if(Number.isFinite(dragFingerY)){
        if(dragFingerY<minTop+height+84)top=maxTop;
      }else{
        const d=chart.drawingPreview||this.drawing;
        const g=d?DrawingModel.geometry(chart,d):null;
        if(g&&Number.isFinite(g.top)&&Number.isFinite(g.bottom)){
          const drawTop=rect.top+g.top,drawBottom=rect.top+g.bottom;
          const overlapsTop=drawTop<minTop+height+46&&drawBottom>minTop-8;
          const overlapsBottom=drawBottom>maxTop-24&&drawTop<maxTop+height+8;
          if(overlapsTop&&!overlapsBottom)top=maxTop;
        }
      }
    }
    this.toolbar.style.left=`${Math.max(minLeft,Math.min(maxLeft,left))}px`;
    this.toolbar.style.top=`${Math.max(minTop,Math.min(maxTop,top))}px`;
  }
  clear(){if(typeof window!=='undefined')window.QTMobileHandleGuide?.clear?.();this.closeInline?.(true);this.closeTbPopover();const chart=this.selection?.chart||this.multiSelection?.chart||this.marquee?.chart;this.selection=null;this.multiSelection=null;this.marquee=null;this.toolbar.hidden=true;if(chart){chart.drawingPreview=null;chart.renderDrawings();}}
  preview(draft){if(!this.selection)return;this.selection.chart.drawingPreview=draft;this.selection.chart.renderDrawings({viewportOnly:true});}
  commit(value,opts={}){
    if(!this.selection)return;
    const c=this.selection.chart,index=c.drawings.findIndex(d=>d.id===this.selection.id);if(index<0)return;
    const normalized=DrawingModel.normalize(structuredClone(value));
    c.drawings[index]=normalized;c.drawingPreview=null;
    if(opts.rememberStyle!==false&&typeof DrawingModel.rememberStyle==='function')DrawingModel.rememberStyle(normalized);
    this.manager.saveDrawings(c);this.updateToolbar();c.renderDrawings();
  }
  remove(){
    if(this.multiSelection?.ids?.size){
      if(this.manager.drawingsLocked)return window.showToast?.(typeof ui==='function'?ui('Unlock drawing before deleting.'):'Unlock drawing before deleting.','alert');
      const c=this.multiSelection.chart,ids=this.multiSelection.ids;
      const before=c.drawings.length;
      c.drawings=c.drawings.filter(d=>!ids.has(d.id)||d.locked);
      if(c.drawings.length===before)return window.showToast?.(typeof ui==='function'?ui('Unlock drawing before deleting.'):'Unlock drawing before deleting.','alert');
      this.manager.saveDrawings(c);this.clear();return;
    }
    if(!this.drawing)return;if(this.drawing.locked||this.manager.drawingsLocked)return window.showToast?.(typeof ui==='function'?ui('Unlock drawing before deleting.'):'Unlock drawing before deleting.','alert');const c=this.selection.chart;c.drawings=c.drawings.filter(d=>d.id!==this.selection.id);this.manager.saveDrawings(c);this.clear();
  }
  open(tab='style',opts=undefined){if(this.toolbar){const m=this.toolbar.querySelector?.('.drawing-more');if(m)m.hidden=true;}if(this.drawing)this.settings.open(this.selection.chart,this.drawing,tab,opts);}
  plotRight(chart){return DrawingModel.plotRight(chart);}
  find(chart,x,y){if(chart.drawingsHidden||x<0||y<0||x>=this.plotRight(chart)||y>chart.plotBottom)return null;const area=new Set(['volume_profile','box','fib','position','measure']);const selId=this.selection?.chart===chart?this.selection.id:null;let fallback=null;for(let i=chart.drawings.length-1;i>=0;i--){const d=chart.drawings[i];if(d.isTemp)continue;const handle=DrawingModel.hit(chart,d,x,y,d.id===selId);if(!handle)continue;if((d.locked||this.manager.drawingsLocked)&&handle==='body'&&area.has(d.type)){if(!fallback)fallback={drawing:d,handle};continue;}return {drawing:d,handle};}return fallback;}
  cursor(chart,hit){
    if(!hit||hit.drawing.locked||this.manager.drawingsLocked)return '';
    if(hit.drawing.type==='vline')return 'ew-resize';
    if(hit.handle==='body')return 'move';
    if(hit.handle.endsWith('_time')||hit.handle==='p1_right')return 'ew-resize';
    if(hit.handle.endsWith('_price')||hit.drawing.type==='hline')return 'ns-resize';
    const g=DrawingModel.geometry(chart,hit.drawing);if(!g)return 'move';
    const same=(g.a.x-g.b.x)*(g.a.y-g.b.y)>=0;
    return ['p1x_p2y','p2x_p1y'].includes(hit.handle)?(same?'nesw-resize':'nwse-resize'):(same?'nwse-resize':'nesw-resize');
  }
  setChartDragScroll(chart,enabled){
    if(typeof window!=='undefined'&&window.QT_IOS_MOBILE){
      chart.chart.applyOptions({handleScroll:{pressedMouseMove:enabled,horzTouchDrag:enabled,vertTouchDrag:enabled}});
    }else{
      chart.chart.applyOptions({handleScroll:{pressedMouseMove:enabled}});
    }
  }
  handlePixel(chart,drawing,handle){
    const g=DrawingModel.geometry(chart,drawing);if(!g)return null;
    if(drawing.type==='volume_profile'&&(handle==='p1_time'||handle==='p2_time')){
      const midY=(g.top+g.bottom)/2,leftH=g.a.x<=g.b.x?'p1_time':'p2_time';
      return {x:handle===leftH?g.left:g.right,y:midY};
    }
    if((drawing.type==='position'||drawing.type==='short_position')&&g.c){
      const ph=DrawingModel.positionHandles(g).find(item=>item.handle===handle);
      if(ph)return ph;
    }
    if(handle==='p1')return g.a;
    if(handle==='p2')return g.b;
    if(handle==='p3')return g.c;
    if(handle==='p1x_p2y')return {x:g.a.x,y:g.b.y};
    if(handle==='p2x_p1y')return {x:g.b.x,y:g.a.y};
    if(drawing.type==='box'){
      return DrawingModel.boxEdges(g).find(item=>item.handle===handle)||null;
    }
    return null;
  }
  activeHandlePoint(chart,d,handle,fallbackPt=null){
    if(!d||!handle||handle==='body')return null;
    if(handle==='p1')return d.p1||fallbackPt;
    if(handle==='p2')return d.p2||fallbackPt;
    if(handle==='p3')return d.p3||fallbackPt;
    if(handle==='p1x_p2y'&&d.p1&&d.p2)return {time:d.p1.time,price:d.p2.price};
    if(handle==='p2x_p1y'&&d.p1&&d.p2)return {time:d.p2.time,price:d.p1.price};
    if(handle==='p1_right'&&d.p1&&d.p2)return {time:d.p2.time,price:d.p1.price};
    const midBoxTime=()=>{
      if(!chart||!d.p1||!d.p2)return null;
      const i1=DrawingModel.logicalIndex(chart,d.p1.time),i2=DrawingModel.logicalIndex(chart,d.p2.time);
      return (Number.isFinite(i1)&&Number.isFinite(i2))?DrawingModel.timeAt(chart,Math.round((i1+i2)/2)):Math.round((d.p1.time+d.p2.time)/2);
    };
    if(handle==='p1_price'&&d.p1)return {time:d.type==='box'?(midBoxTime()??d.p1.time):d.p1.time,price:d.p1.price};
    if(handle==='p2_price'&&d.p2)return {time:d.type==='box'?(midBoxTime()??d.p2.time):(d.p1?.time??d.p2.time),price:d.p2.price};
    if(handle==='p3_price'&&d.p3)return {time:d.p1?.time??d.p3.time,price:d.p3.price};
    if(handle==='p1_time'&&d.p1)return {time:d.p1.time,price:d.p2?(d.p1.price+d.p2.price)/2:(fallbackPt?.price??d.p1.price)};
    if(handle==='p2_time'&&d.p2)return {time:d.p2.time,price:d.p1?(d.p1.price+d.p2.price)/2:(fallbackPt?.price??d.p2.price)};
    return fallbackPt||d.p1||null;
  }
  bind(chart){
    chart.container.addEventListener('pointerdown',event=>{
      if(event.button!==0||this.manager.activeTool!=='crosshair'||event.target.closest('button,input,select,textarea,.indicator-tables,.tv-trade-pill,.chart-nav-controls'))return;
      const rect=chart.container.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
      if(x<0||y<0||x>=this.plotRight(chart)||y>chart.plotBottom){this._lockedClick=null;return;}
      const hit=this.find(chart,x,y);
      if((event.ctrlKey||event.metaKey)&&(!hit||hit.drawing.locked||this.manager.drawingsLocked)){
        event.preventDefault();event.stopImmediatePropagation();chart.container.dispatchEvent(new CustomEvent('chart-activate'));
        this.selection=null;this.multiSelection=null;this.toolbar.hidden=true;
        this.marquee={chart,startX:x,startY:y,x,y,pointer:event.pointerId};
        this.setChartDragScroll(chart,false);try{chart.container.setPointerCapture?.(event.pointerId);}catch{}
        chart.renderDrawings();
        return;
      }
      if(!hit){this._lockedClick=null;this.clear();return;}
      if(hit.drawing.locked||this.manager.drawingsLocked){this._lockedClick={chart,drawing:hit.drawing,x,y};return;}
      event.preventDefault();event.stopImmediatePropagation();chart.container.dispatchEvent(new CustomEvent('chart-activate'));
      this.select(chart,hit.drawing);
      const start=DrawingModel.fromPixel(chart,x,y);if(!start)return;
      const cloneOnMove=Boolean((event.altKey||event.ctrlKey||event.metaKey)&&hit.handle==='body');
      let offsetX=0,offsetY=0;
      const isTouchDrag=event.pointerType==='touch';
      if(hit.handle&&hit.handle!=='body'&&isTouchDrag){
        const hp=this.handlePixel(chart,hit.drawing,hit.handle);
        if(hp&&Number.isFinite(hp.x)&&Number.isFinite(hp.y)){
          const ox=hp.x-x,oy=hp.y-y;
          if(hit.handle.endsWith('_price')){
            if(Math.abs(oy)<=32){offsetX=0;offsetY=oy;}
          }else if(hit.handle.endsWith('_time')){
            if(Math.abs(ox)<=32){offsetX=ox;offsetY=0;}
          }else if(Math.hypot(ox,oy)<=32){
            offsetX=ox;offsetY=oy;
          }
        }
      }
      this.drag={chart,handle:hit.handle,start,original:structuredClone(hit.drawing),pointer:event.pointerId,startX:x,startY:y,offsetX,offsetY,cloneOnMove,isTouch:isTouchDrag};
      if(isTouchDrag&&hit.handle&&hit.handle!=='body'&&hit.drawing.type!=='text'&&typeof window!=='undefined'){
        const guidePt=this.activeHandlePoint(chart,hit.drawing,hit.handle,start);
        if(guidePt)window.QTMobileHandleGuide?.update?.(chart,guidePt,hit.handle);
      }
      this.setChartDragScroll(chart,false);try{chart.container.setPointerCapture?.(event.pointerId);}catch{}
      this.placeToolbar();
    },true);
    chart.container.addEventListener('pointermove',event=>{
      if(this.marquee?.chart===chart){
        if(event.pointerId!=null&&this.marquee.pointer!=null&&event.pointerId!==this.marquee.pointer)return;
        const rect=chart.container.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;
        this.marquee.x=x;this.marquee.y=y;
        const box={left:Math.min(this.marquee.startX,x),right:Math.max(this.marquee.startX,x),top:Math.min(this.marquee.startY,y),bottom:Math.max(this.marquee.startY,y)};
        const ids=new Set();
        if(!chart.drawingsHidden){
          for(const d of chart.drawings)if(!d.isTemp&&DrawingModel.inRect?.(chart,d,box))ids.add(d.id);
        }
        this.multiSelection=ids.size?{chart,ids}:null;
        chart.renderDrawings();
        event.preventDefault();event.stopImmediatePropagation();
        return;
      }
      if(!this.drag||this.drag.chart!==chart){
        if(!event.buttons&&this.manager.activeTool==='crosshair'&&!event.target.closest('button,input,select,.indicator-tables')){
          const rect=chart._cachedRect?.width>0?chart._cachedRect:chart.container.getBoundingClientRect();
          const cursor=this.cursor(chart,this.find(chart,event.clientX-rect.left,event.clientY-rect.top));chart.container.style.cursor=cursor;if(cursor)chart.container.style.setProperty('--drawing-cursor',cursor);else chart.container.style.removeProperty('--drawing-cursor');
        }return;
      }
      if(event.pointerId!=null&&this.drag.pointer!=null&&event.pointerId!==this.drag.pointer)return;
      this.drag.lastPointer={clientX:event.clientX,clientY:event.clientY,ctrlKey:event.ctrlKey,metaKey:event.metaKey,altKey:event.altKey,shiftKey:event.shiftKey};
      if(!this.applyDrag(event))return;
      event.preventDefault();event.stopImmediatePropagation();
    },true);
    const finishMarquee=()=>{
      if(!this.marquee||this.marquee.chart!==chart)return false;
      const {pointer}=this.marquee;this.marquee=null;
      if(chart.container.hasPointerCapture(pointer))chart.container.releasePointerCapture(pointer);
      this.setChartDragScroll(chart,true);
      const ids=this.multiSelection?.ids;
      if(ids?.size===1){
        const single=chart.drawings.find(d=>ids.has(d.id));
        if(single){this.select(chart,single);return true;}
      }else if(ids?.size>1){
        const first=chart.drawings.find(d=>ids.has(d.id));
        if(first){this.selection={chart,id:first.id};this.toolbar.hidden=false;this.toolbar.querySelector('.drawing-more').hidden=true;this.updateToolbar();chart.renderDrawings();return true;}
      }
      this.clear();return true;
    };
    chart.container.addEventListener('pointerup',event=>{
      if(finishMarquee()){event.preventDefault();event.stopImmediatePropagation();return;}
      if(this._lockedClick?.chart===chart){
        const lc=this._lockedClick;this._lockedClick=null;
        const rect=chart.container.getBoundingClientRect();
        const lockTol=(typeof window!=='undefined'&&window.QT_IOS_MOBILE)?12:4;
        if(Math.hypot(event.clientX-rect.left-lc.x,event.clientY-rect.top-lc.y)<lockTol)this.select(chart,lc.drawing);
      }
      if(!this.drag||this.drag.chart!==chart)return;
      if(event.pointerId!=null&&this.drag.pointer!=null&&event.pointerId!==this.drag.pointer)return;
      event.preventDefault();event.stopImmediatePropagation();
      if(this.drag.changed&&Number.isFinite(event.clientX))this.applyDrag(event);
      const draft=this.drag.changed?this.drag.draft:null;this.cancelDrag(!!draft);if(draft){delete draft.isTemp;this.commit(draft,{rememberStyle:false});}
    },true);
    chart.container.addEventListener('pointercancel',event=>{
      if(this._lockedClick?.chart===chart)this._lockedClick=null;
      if(this.marquee?.chart===chart&&event?.pointerId!=null&&this.marquee.pointer!=null&&event.pointerId!==this.marquee.pointer)return;
      if(this.drag?.chart===chart&&event?.pointerId!=null&&this.drag.pointer!=null&&event.pointerId!==this.drag.pointer)return;
      if(!finishMarquee())this.cancelDrag();
    },true);
    chart.container.addEventListener('lostpointercapture',event=>{
      if(this.marquee?.chart===chart&&event?.pointerId!=null&&this.marquee.pointer!=null&&event.pointerId!==this.marquee.pointer)return;
      if(this.drag?.chart===chart&&event?.pointerId!=null&&this.drag.pointer!=null&&event.pointerId!==this.drag.pointer)return;
      if(!finishMarquee())this.cancelDrag();
    },true);
    chart.container.addEventListener('pointerleave',()=>{if(!this.drag){chart.container.style.cursor='';chart.container.style.removeProperty('--drawing-cursor');}});
    chart.container.addEventListener('dblclick',event=>{
      if(this.manager.activeTool!=='crosshair'||event.target.closest('button,input,select,textarea'))return;
      const rect=chart.container.getBoundingClientRect(),hit=this.find(chart,event.clientX-rect.left,event.clientY-rect.top);
      if(hit){
        event.preventDefault();event.stopImmediatePropagation();this.select(chart,hit.drawing);
        if(hit.drawing.type==='text'&&!hit.drawing.locked&&!this.manager.drawingsLocked)this.editInline(chart,hit.drawing,false);
        else this.open();
      }
    },true);
  }
  applyDrag(input){
    if(!this.drag)return false;
    const {chart,handle,original,start}=this.drag;
    const rect=chart.container.getBoundingClientRect(),rawX=input.clientX-rect.left,rawY=input.clientY-rect.top;
    if(Math.hypot(rawX-this.drag.startX,rawY-this.drag.startY)<3&&!this.drag.changed)return false;
    const x=rawX+(this.drag.offsetX||0),y=rawY+(this.drag.offsetY||0);
    if(this.drag.cloneOnMove&&!this.drag.clonedId){
      const cloneId=globalThis.crypto?.randomUUID?.()||('draw_'+Date.now()+'_'+Math.random().toString(36).slice(2,7));
      this.drag.clonedId=cloneId;
      chart.drawings.push({...structuredClone(original),id:cloneId,locked:false,isTemp:true});
      this.selection={chart,id:cloneId};
    }
    let d=structuredClone(original);
    if(this.drag.clonedId){d.id=this.drag.clonedId;d.locked=false;d.isTemp=true;}
    const lockAxis=handle==='body'&&Boolean(input.shiftKey||this.manager.angleSnapEnabled);
    const lockHorz=!lockAxis||Math.abs(rawX-this.drag.startX)>=Math.abs(rawY-this.drag.startY);
    if(d.type==='text'&&d.anchored){
      const baseX=Number.isFinite(original.anchorX)?original.anchorX:this.drag.startX;
      const baseY=Number.isFinite(original.anchorY)?original.anchorY:this.drag.startY;
      d.anchorX=baseX+((!lockAxis||lockHorz)?(rawX-this.drag.startX):0);
      d.anchorY=baseY+((!lockAxis||!lockHorz)?(rawY-this.drag.startY):0);
      this.drag.changed=true;this.drag.draft=d;this.preview(d);
      return true;
    }
    let point=DrawingModel.fromPixel(chart,x,y);if(!point)return false;
    const snapInput=(this.drag.offsetX||this.drag.offsetY)?{...input,clientX:rect.left+x,clientY:rect.top+y}:input;
    if(handle!=='body')point=this.manager.snapPoint(chart,point.time,point.price,snapInput);
    if((input.shiftKey||this.manager.angleSnapEnabled)&&(original.type==='line'||original.type==='ray')&&(handle==='p1'||handle==='p2')){
      const anchor=handle==='p1'?original.p2:original.p1;
      point=DrawingModel.constrainLinePoint(chart,anchor,point,{x,y});
    }
    const mobTick=(typeof window!=='undefined'&&window.QT_IOS_MOBILE)
      ?((typeof TerminalAssets!=='undefined'&&typeof TerminalAssets.tickSize==='function'?TerminalAssets.tickSize(chart.symbol,chart.metadata):Number(chart.metadata?.tickSize))||0)
      :0;
    const roundMob=px=>(mobTick>0&&Number.isFinite(px))?(v=>Object.is(v,-0)?0:v)(Number((Math.round(px/mobTick)*mobTick).toFixed(8))):px;
    if(mobTick>0&&point&&Number.isFinite(point.price))point={...point,price:roundMob(point.price)};
    const startPrice=mobTick>0&&Number.isFinite(start?.price)?roundMob(start.price):start.price;
    const rawDelta=Math.round(DrawingModel.logicalIndex(chart,point.time)-DrawingModel.logicalIndex(chart,start.time));
    const delta=(!lockAxis||lockHorz)?rawDelta:0;
    const priceDelta=(!lockAxis||!lockHorz)?roundMob(point.price-startPrice):0;
    if(d.type==='position'){
      const isLong=d.side==='short'?false:(d.side==='long'?true:d.p2.price>=d.p1.price);
      const tick=(typeof TerminalAssets!=='undefined'&&TerminalAssets.tickSize?TerminalAssets.tickSize(chart.symbol,chart.metadata):chart.metadata?.tickSize)||0.0001;
      if(handle==='p1_right'){d.p2.time=point.time;if(d.p3)d.p3.time=point.time;}
      else if(handle==='p2_price'){d.p2.price=isLong?Math.max(d.p1.price+tick,point.price):Math.min(d.p1.price-tick,point.price);}
      else if(handle==='p3_price'&&d.p3){d.p3.price=isLong?Math.min(d.p1.price-tick,point.price):Math.max(d.p1.price+tick,point.price);}
      else if(handle==='p1'){d.p1=point;if(d.p2)d.p2.price=isLong?Math.max(point.price+tick,d.p2.price):Math.min(point.price-tick,d.p2.price);if(d.p3)d.p3.price=isLong?Math.min(point.price-tick,d.p3.price):Math.max(point.price+tick,d.p3.price);}
      else if(handle==='p2'){d.p2.time=point.time;if(d.p3)d.p3.time=point.time;d.p2.price=isLong?Math.max(d.p1.price+tick,point.price):Math.min(d.p1.price-tick,point.price);}
      else if(handle==='p3'&&d.p3){d.p3.time=point.time;if(d.p2)d.p2.time=point.time;d.p3.price=isLong?Math.min(d.p1.price-tick,point.price):Math.max(d.p1.price+tick,point.price);}
      else {for(const key of original.p3?['p1','p2','p3']:['p1','p2']){d[key].time=DrawingModel.timeAt(chart,DrawingModel.logicalIndex(chart,original[key].time)+delta);d[key].price=original[key].price+priceDelta;}}
    }
    else if(handle==='p1'||handle==='p2'||handle==='p3')d[handle]=point;
    else if(handle==='p1x_p2y'){d.p1.time=point.time;d.p2.price=point.price;}
    else if(handle==='p2x_p1y'){d.p2.time=point.time;d.p1.price=point.price;}
    else if(['p1_time','p2_time','p1_price','p2_price'].includes(handle))d=DrawingModel.resizeBox(original,handle,point);
    else {for(const key of original.p3?['p1','p2','p3']:original.p2?['p1','p2']:['p1']){d[key].time=DrawingModel.timeAt(chart,DrawingModel.logicalIndex(chart,original[key].time)+delta);if(d.type!=='volume_profile')d[key].price=original[key].price+priceDelta;}}
    if(d.type==='brush'&&original.points&&handle==='body'){
      d.points=original.points.map(p=>({time:DrawingModel.timeAt(chart,DrawingModel.logicalIndex(chart,p.time)+delta,true),price:p.price+priceDelta}));
      d.p1={...d.points[0]};
    }
    this.drag.changed=true;this.drag.draft=d;this.preview(d);
    if((this.drag.isTouch||input?.pointerType==='touch')&&handle&&handle!=='body'&&d.type!=='text'&&typeof window!=='undefined'){
      const guidePt=this.activeHandlePoint(chart,d,handle,point);
      if(guidePt)window.QTMobileHandleGuide?.update?.(chart,guidePt,handle);
    }
    return true;
  }
  editInline(chart,drawing,isNew=false){
    this.closeInline(true);
    const isMobile=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    if(isMobile){
      this.select(chart,drawing);
      this.open('text',{isNew:Boolean(isNew)});
      const textInput=document.getElementById?.('drawing-text');
      if(textInput){
        textInput.focus?.({preventScroll:true});
        textInput.select?.();
        if(typeof document!=='undefined'&&typeof document.addEventListener==='function'&&typeof setTimeout==='function'){
          let timer=null;
          const reinforce=()=>{
            if(timer)clearTimeout(timer);
            document.removeEventListener?.('touchend',reinforce,true);
            if(this.settings?.root?.classList?.contains?.('show')){
              textInput.focus?.({preventScroll:true});
              if(isNew||textInput.value==='Text')textInput.select?.();
            }
          };
          document.addEventListener('touchend',reinforce,true);
          timer=setTimeout(()=>document.removeEventListener?.('touchend',reinforce,true),120);
        }
      }
      return;
    }
    const g=DrawingModel.geometry(chart,drawing);if(!g)return;
    const st=drawing.textStyle||{},sz=st.size||14,pad=sz/6,lh=sz*1.25;
    const originalText=drawing.text||'';
    drawing._editingInline=true;chart.renderDrawings();
    const ta=document.createElement('textarea');
    ta.className='tv-inline-text-editor';
    ta.value=originalText;
    ta.spellcheck=false;
    ta.style.cssText=`position:absolute;left:${g.a.x-pad}px;top:${g.a.y-pad}px;z-index:30;margin:0;padding:${pad}px;box-sizing:border-box;border:1.5px solid #2962ff;border-radius:2px;outline:none;resize:none;overflow:hidden;min-width:60px;font:${st.italic?'italic ':''}${st.bold?'bold ':''}${sz}px/${lh}px var(--font-ui);color:${st.color||'#2962ff'};background:${st.fillBackground?DrawingModel.rgba(st.backgroundColor||'#2962ff',st.backgroundOpacity??25):'transparent'};white-space:${st.wordWrap?'pre-wrap':'pre'};`;
    const syncSize=()=>{
      if(st.wordWrap){
        ta.style.width=((st.wordWrapWidth||200)+pad*2)+'px';
      }else{
        ta.style.width='1px';
        ta.style.width=Math.max(60,ta.scrollWidth+4)+'px';
      }
      ta.style.height='1px';
      ta.style.height=Math.max(lh+pad*2,ta.scrollHeight)+'px';
    };
    const cleanup=(commit)=>{
      if(!this.inlineEdit)return;
      const cur=this.inlineEdit;this.inlineEdit=null;
      delete cur.drawing._editingInline;
      cur.ta.remove();
      if(commit){
        const next=cur.ta.value;
        if(!next.trim()){
          cur.chart.drawings=cur.chart.drawings.filter(d=>d.id!==cur.drawing.id);
          this.manager.saveDrawings(cur.chart);
          if(this.selection?.id===cur.drawing.id){this.selection=null;this.toolbar.hidden=true;}
        }else{
          cur.drawing.text=next;
          this.manager.saveDrawings(cur.chart);
        }
      }else if(cur.isNew){
        cur.chart.drawings=cur.chart.drawings.filter(d=>d.id!==cur.drawing.id);
        this.manager.saveDrawings(cur.chart);
        if(this.selection?.id===cur.drawing.id){this.selection=null;this.toolbar.hidden=true;}
      }else{
        cur.drawing.text=cur.originalText;
      }
      cur.chart.renderDrawings();
    };
    this.inlineEdit={chart,drawing,ta,isNew,originalText,cleanup};
    for(const ev of ['pointerdown','mousedown','click','dblclick'])ta.addEventListener(ev,e=>e.stopPropagation());
    ta.addEventListener('input',syncSize);
    ta.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();cleanup(false);}
      else if(e.key==='Enter'&&(!e.shiftKey||e.ctrlKey||e.metaKey)){e.preventDefault();cleanup(true);}
    });
    ta.addEventListener('blur',()=>cleanup(true));
    chart.container.appendChild(ta);
    syncSize();
    ta.focus();
    if(isNew&&originalText==='Text')ta.select();
  }
  closeInline(commit=true){this.inlineEdit?.cleanup?.(commit);}
  cancelDrag(keepTemp=false){if(typeof window!=='undefined')window.QTMobileHandleGuide?.clear?.();if(!this.drag)return;const {chart,pointer,clonedId,original}=this.drag;this.drag=null;if(clonedId&&!keepTemp){chart.drawings=chart.drawings.filter(d=>d.id!==clonedId);if(original?.id)this.selection={chart,id:original.id};}if(chart.container.hasPointerCapture(pointer))chart.container.releasePointerCapture(pointer);this.setChartDragScroll(chart,true);chart.drawingPreview=null;chart.renderDrawings();}
  renderHandles(chart,ctx){
    const isMobile=typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    const handleR=isMobile?7:4;
    const strokeW=isMobile?2:1.5;
    if(this.marquee?.chart===chart){
      const x=Math.min(this.marquee.startX,this.marquee.x),y=Math.min(this.marquee.startY,this.marquee.y);
      const w=Math.abs(this.marquee.x-this.marquee.startX),h=Math.abs(this.marquee.y-this.marquee.startY);
      ctx.save();ctx.fillStyle='rgba(41, 98, 255, 0.12)';ctx.strokeStyle='#2962ff';ctx.lineWidth=1;ctx.setLineDash([4,3]);
      ctx.fillRect(x,y,w,h);ctx.strokeRect(x,y,w,h);ctx.restore();
    }
    const anchorFill=chart.config?.bg||chart.appearance?.bg||'#131722';
    if(this.multiSelection?.chart===chart&&this.multiSelection.ids.size>1){
      for(const d of chart.drawings){
        if(!this.multiSelection.ids.has(d.id)||chart.drawingsHidden||!DrawingModel.visible(d,chart.currentTimeframe))continue;
        const g=DrawingModel.geometry(chart,d);if(!g)continue;
        const pts=d.type==='brush'&&d.points?.length?(d.points.length>1?[DrawingModel.point(chart,d.points[0]),DrawingModel.point(chart,d.points.at(-1))]:[DrawingModel.point(chart,d.points[0])]):d.type==='curve'&&g.c?[g.a,g.b,g.c]:d.p2?[g.a,g.b]:[g.a];
        ctx.save();ctx.fillStyle=anchorFill;ctx.strokeStyle=d.locked||this.manager.drawingsLocked?'#777':'#2962ff';ctx.lineWidth=1.5;ctx.setLineDash([]);
        pts.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).forEach(p=>{ctx.beginPath();ctx.arc(p.x,p.y,handleR,0,Math.PI*2);ctx.fill();ctx.stroke();});ctx.restore();
      }
      if(this.selection?.chart===chart)this.placeToolbar();
      return;
    }
    if(this.selection?.chart!==chart)return;
    const d=chart.drawingPreview||this.drawing;
    if(!d){this.clear();return;}
    if(chart.drawingsHidden||!DrawingModel.visible(d,chart.currentTimeframe)){this.toolbar.hidden=true;return;}
    this.toolbar.hidden=isMobile&&this.drag?.chart===chart&&!!this.drag.changed;
    const g=DrawingModel.geometry(chart,d);if(!g)return;
    let points;
    if(d.type==='brush'&&d.points?.length){
      const first=DrawingModel.point(chart,d.points[0]),last=DrawingModel.point(chart,d.points[d.points.length-1]);
      points=d.points.length>1?[first,last]:[first];
    } else if(d.type==='volume_profile'){
      const midY=(g.top+g.bottom)/2;
      points=[{x:g.left,y:midY},{x:g.right,y:midY}];
    } else if(d.type==='position'&&g.c){
      points=DrawingModel.positionHandles(g);
    } else {
      points=[g.a];
      if(d.p2)points.push(g.b);
      if(d.type==='curve'&&g.c)points.push(g.c);
      if(d.type==='box')points.push({x:g.a.x,y:g.b.y},{x:g.b.x,y:g.a.y});
    }
    ctx.save();ctx.fillStyle=anchorFill;ctx.strokeStyle=d.locked||this.manager.drawingsLocked?'#777':'#2962ff';ctx.lineWidth=strokeW;ctx.setLineDash([]);
    if(d.type==='text'){
      const st=d.textStyle||{},sz=st.size||14;
      ctx.font=`${st.italic?'italic ':''}${st.bold?'bold ':''}${sz}px 'Inter', sans-serif`;
      const { pad, boxW, boxH } = DrawingModel.textBoxSize(ctx, d);
      ctx.strokeRect(g.a.x-pad,g.a.y-pad,boxW,boxH);
    }
    points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).forEach(p=>{
      if(isMobile){
        ctx.beginPath();ctx.arc(p.x,p.y,handleR+1.5,0,Math.PI*2);
        ctx.strokeStyle='rgba(248,249,250,0.45)';ctx.lineWidth=1;ctx.stroke();
        ctx.strokeStyle=d.locked||this.manager.drawingsLocked?'#777':'#2563eb';ctx.lineWidth=strokeW;
      }
      ctx.beginPath();ctx.arc(p.x,p.y,handleR,0,Math.PI*2);ctx.fill();ctx.stroke();
    });ctx.restore();this.placeToolbar();
    if(d.type==='box'){
      ctx.save();ctx.fillStyle=anchorFill;ctx.strokeStyle=d.locked||this.manager.drawingsLocked?'#777':'#2962ff';ctx.lineWidth=strokeW;ctx.setLineDash([]);
      const boxHalf=handleR,boxSize=handleR*2;
      for(const p of DrawingModel.boxEdges(g)){
        ctx.beginPath();
        if(ctx.roundRect)ctx.roundRect(p.x-boxHalf,p.y-boxHalf,boxSize,boxSize,2);
        else ctx.rect(p.x-boxHalf,p.y-boxHalf,boxSize,boxSize);
        ctx.fill();ctx.stroke();
      }
      ctx.restore();
    }
  }
}


class DrawingManager {
  constructor() {
    this.activeTool = 'crosshair';
    this.magnetEnabled = false;
    this.magnetMode = 'weak';
    this.angleSnapEnabled = false;
    this.drawingsLocked = false;
    this.drawingsHidden = false;
    this.stayInDrawingMode = false;
    this._brushCancels = [];
    this.drawingState = null;
    this.lastPointer = null;
    this.hoverPointer = null;
    this.measureSession = null;

    this.undoStacks = new Map();
    this.redoStacks = new Map();
    this.editor = new DrawingEditor(this);
    this.initHotkeys();
    const magnet=Workspace.read('terminal_magnet_v1',{});this.magnetEnabled=!!magnet.enabled;this.magnetMode=magnet.mode==='strong'&&magnet.explicit?'strong':'weak';this.updateMagnetButtons();
    try { if (typeof localStorage !== 'undefined') localStorage.removeItem('terminal_stay_drawing_v1'); } catch {}
  }

  setTool(tool) {
    if (tool === 'lock') {
      this.toggleLock();
      return;
    }

    if (tool === 'eye') {
      this.toggleEye();
      return;
    }

    if (tool === 'trash') {
      if (this.drawingsLocked) {
        if (typeof showToast === 'function') {
          const msg = typeof TerminalLanguage !== 'undefined' ? TerminalLanguage.text('Drawings are locked') : 'Drawings are locked';
          showToast(msg, 'error');
        }
        return;
      }
      if (window.currentActiveChart) {
        window.currentActiveChart.drawings = (window.currentActiveChart.drawings || []).filter(d => d.locked);
        window.currentActiveChart.renderDrawings();
        this.saveDrawings(window.currentActiveChart);
      }
      return;
    }

    if (tool === 'magnet') {
      this.setMagnet(!this.magnetEnabled);
      return;
    }

    if (tool === 'stay') return;

    if (this.activeTool === 'brush' && tool !== 'brush') {
      this._brushCancels?.forEach(fn => fn());
    }
    if (this.measureSession) this.clearMeasure();
    if (this.drawingState?.chart) {
      this.drawingState.chart.drawings = this.drawingState.chart.drawings.filter(d => !d.isTemp);
      this.drawingState.chart.renderDrawings();
    }
    if (tool !== 'crosshair') this.editor.clear();
    if (tool === 'position') this.positionSide = 'long';
    else if (tool === 'short_position') this.positionSide = 'short';
    this.activeTool = tool;
    for(const chart of window.charts||[]){chart.container.style.cursor='';chart.container.style.removeProperty('--drawing-cursor');for(const button of chart.alertOverlay?.buttons.values()||[])button.style.pointerEvents=tool==='crosshair'?'auto':'none';}
    this.drawingState = null;
    this.lastPointer = null;

    document.querySelectorAll('.tool-btn, .ft-btn').forEach(btn => {
      if (btn.dataset.tool === 'magnet' || btn.dataset.tool === 'stay' || btn.dataset.tool === 'lock' || btn.dataset.tool === 'eye') return;
      btn.classList.toggle('active', btn.dataset.tool === tool);
    });
  }

  setAngleSnap(enabled = !this.angleSnapEnabled) {
    this.angleSnapEnabled = !!enabled;
    if (typeof document !== 'undefined') {
      document.querySelectorAll('[data-action="angle"], #tt-hud-angle').forEach(btn => {
        btn.classList.toggle('active', this.angleSnapEnabled);
        btn.setAttribute('aria-pressed', String(this.angleSnapEnabled));
      });
    }
    if (this.drawingState && this.lastPointer) {
      this.updatePreview(this.drawingState.chart, this.lastPointer.clientX, this.lastPointer.clientY, {
        ...this.lastPointer,
        shiftKey: Boolean(this.lastPointer.shiftKey || this.angleSnapEnabled)
      });
    }
    this.editor?.updateToolbar?.();
  }

  finishDrawingTool() {
    if (this.activeTool !== 'brush') this.setTool('crosshair');
  }

  cancelActiveDrawing() {
    let handled = false;
    if (this.measureSession) {
      this.clearMeasure();
      handled = true;
    }
    if (this.drawingState) {
      const target = this.drawingState.chart || (typeof window !== 'undefined' ? window.currentActiveChart : null);
      if (target) {
        target.drawings = (target.drawings || []).filter(d => !d.isTemp);
        target.renderDrawings();
      }
      this.drawingState = null;
      this.lastPointer = null;
      handled = true;
    }
    if (this.activeTool !== 'crosshair') {
      this.setTool('crosshair');
      handled = true;
    }
    return handled;
  }

  dropHorizontalAtCursor(fallbackChart) {
    if (this.drawingsLocked) return null;
    const hp = this.hoverPointer;
    const chart = (hp?.chart && (!fallbackChart || hp.chart === fallbackChart)) ? hp.chart : fallbackChart;
    if (!chart) return null;
    const pt = (hp?.chart === chart && Number.isFinite(hp.clientX) && Number.isFinite(hp.clientY))
      ? this.resolvePoint(chart, hp.clientX, hp.clientY, hp)
      : null;
    if (!pt) {
      this.setTool('hline');
      return null;
    }
    const tick = chart.metadata?.tickSize;
    const price = Number.isFinite(tick) && tick > 0 ? Math.round(pt.price / tick) * tick : pt.price;
    const d = DrawingModel.normalize({ ...DrawingModel.defaults('hline'), id: globalThis.crypto?.randomUUID?.() || ('draw_' + Date.now()), type: 'hline', p1: { time: pt.time, price } });
    chart.drawings.push(d);
    this.saveDrawings(chart);
    this.setTool('crosshair');
    this.editor.select(chart, d);
    chart.renderDrawings();
    return d;
  }

  dropHorizontalRayAtCursor(fallbackChart) {
    if (this.drawingsLocked) return null;
    const hp = this.hoverPointer;
    const chart = (hp?.chart && (!fallbackChart || hp.chart === fallbackChart)) ? hp.chart : fallbackChart;
    if (!chart) return null;
    const pt = (hp?.chart === chart && Number.isFinite(hp.clientX) && Number.isFinite(hp.clientY))
      ? this.resolvePoint(chart, hp.clientX, hp.clientY, hp)
      : null;
    if (!pt) {
      this.setTool('hray');
      return null;
    }
    const tick = chart.metadata?.tickSize;
    const price = Number.isFinite(tick) && tick > 0 ? Math.round(pt.price / tick) * tick : pt.price;
    const d = DrawingModel.normalize({ ...DrawingModel.defaults('hray'), id: globalThis.crypto?.randomUUID?.() || ('draw_' + Date.now()), type: 'hray', p1: { time: pt.time, price } });
    chart.drawings.push(d);
    this.saveDrawings(chart);
    this.setTool('crosshair');
    this.editor.select(chart, d);
    chart.renderDrawings();
    return d;
  }

  updateMagnetButtons(){
    document.querySelectorAll('.tool-btn[data-tool="magnet"], .ft-btn[data-tool="magnet"]').forEach(btn=>{
      btn.classList.toggle('active',this.magnetEnabled);btn.setAttribute('aria-pressed',String(this.magnetEnabled));
      const label = `Magnet: ${this.magnetEnabled?'On':'Off'} · ${this.magnetMode==='weak'?'Weak':'Strong'} (Ctrl: temporary toggle)`;
      if (btn.closest?.('#left-sidebar')) btn.setAttribute('aria-label', label);
      else btn.title = label;
    });
  }
  setMagnet(enabled,mode='weak'){const explicit=arguments.length>1&&mode==='strong';this.magnetEnabled=!!enabled;this.magnetMode=explicit?'strong':'weak';this.updateMagnetButtons();Workspace.write('terminal_magnet_v1',{enabled:this.magnetEnabled,mode:this.magnetMode,explicit});}
  snapPoint(chart,time,price,event={}){
    const temporary=!!(event.ctrlKey||event.metaKey);
    if(this.magnetEnabled===temporary)return {time,price};
    const rect=chart.container?.getBoundingClientRect();
    const pixel=rect&&Number.isFinite(event.clientX)?{x:event.clientX-rect.left,y:event.clientY-rect.top}:null;
    return chart.snapToBar(time,price,temporary?'strong':this.magnetMode,pixel);
  }

  bindMagnetCrosshair(chart){
    let pointer=null,updating=false;
    chart.container.addEventListener('mousemove',event=>{
      if(typeof window!=='undefined'&&window.QT_IOS_MOBILE)return;
      if(event.target.closest('button,input,select,.indicator-tables')){pointer=null;if(this.hoverPointer?.chart===chart)this.hoverPointer=null;return;}
      const rect=chart._cachedRect && chart._cachedRect.width > 0 ? chart._cachedRect : (chart._cachedRect = chart.container.getBoundingClientRect());
      pointer={x:event.clientX-rect.left,y:event.clientY-rect.top,ctrlKey:event.ctrlKey,metaKey:event.metaKey};
      this.hoverPointer={chart,clientX:event.clientX,clientY:event.clientY,ctrlKey:event.ctrlKey,metaKey:event.metaKey};
    },true);
    chart.container.addEventListener('mouseleave',()=>{pointer=null;if(this.hoverPointer?.chart===chart)this.hoverPointer=null;chart.chart.clearCrosshairPosition();});
    chart.chart.subscribeCrosshairMove(param=>{
      if(updating||!pointer||!param.point||param.paneIndex>0||chart.container.hidden)return;
      if(pointer.x<0||pointer.x>=chart.container.clientWidth-(chart.chart.priceScale('right').width()||65)||pointer.y<0||pointer.y>=chart.plotBottom)return;
      const temporary=!!(pointer.ctrlKey||pointer.metaKey);
      if(this.magnetEnabled===temporary)return;
      const time=chart.coordinateToTime(pointer.x),price=chart.coordinateToPrice(pointer.y);
      const snapped=chart.snapToBar(time,price,temporary?'strong':this.magnetMode,pointer);
      if(!Number.isFinite(snapped.time)||!Number.isFinite(snapped.price))return;
      // Native Normal mode supplies free movement outside the weak snap radius.
      if(snapped.time===time&&snapped.price===price)return;
      updating=true;
      try{chart.chart.setCrosshairPosition(snapped.price,snapped.time,chart.series);}finally{updating=false;}
    });
  }

  toggleLock() {
    this.drawingsLocked = !this.drawingsLocked;
    const charts = window.charts || (window.currentActiveChart ? [window.currentActiveChart] : []);
    charts.forEach(c => { c.drawingsLocked = this.drawingsLocked; c.renderDrawings(); });

    document.querySelectorAll('.tool-btn[data-tool="lock"], .ft-btn[data-tool="lock"]').forEach(btn => {
      btn.classList.toggle('active', this.drawingsLocked);
    });

  }

  toggleEye() {
    this.drawingsHidden = !this.drawingsHidden;
    const charts = window.charts || (window.currentActiveChart ? [window.currentActiveChart] : []);
    charts.forEach(c => {
      c.drawingsHidden = this.drawingsHidden;
      c.renderDrawings();
    });

    document.querySelectorAll('.tool-btn[data-tool="eye"], .ft-btn[data-tool="eye"]').forEach(btn => {
      btn.classList.toggle('active', this.drawingsHidden);
    });

  }

  resolvePoint(chartEngine, clientX, clientY, event = {}, anchor = null) {
    const rect = chartEngine.container.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    if (x < 0 || y < 0 || x >= DrawingModel.plotRight(chartEngine) || (Number.isFinite(chartEngine.plotBottom) && y >= chartEngine.plotBottom)) return null;

    let time = chartEngine.coordinateToTime(x);
    let price = chartEngine.coordinateToPrice(y);
    if (time === null || !Number.isFinite(price)) return null;

    ({ time, price } = this.snapPoint(chartEngine, time, price, {
      clientX, clientY, ctrlKey: event.ctrlKey, metaKey: event.metaKey
    }));
    let resolved = { time, price };
    if (anchor && (event.shiftKey || this.angleSnapEnabled) && (this.activeTool === 'line' || this.activeTool === 'ray')) {
      resolved = DrawingModel.constrainLinePoint(chartEngine, anchor, resolved, { x, y });
    }
    if (resolved && Number.isFinite(resolved.price) && typeof window !== 'undefined' && window.QT_IOS_MOBILE) {
      const tick = typeof TerminalAssets !== 'undefined' && typeof TerminalAssets.tickSize === 'function'
        ? TerminalAssets.tickSize(chartEngine.symbol, chartEngine.metadata)
        : Number(chartEngine.metadata?.tickSize);
      if (Number.isFinite(tick) && tick > 0) {
        const q = Number((Math.round(resolved.price / tick) * tick).toFixed(8));
        resolved = { ...resolved, price: Object.is(q, -0) ? 0 : q };
      }
    }
    return resolved;
  }

  updatePreview(chartEngine, clientX, clientY, event = {}) {
    if (!this.drawingState || this.drawingState.chart !== chartEngine || this.drawingsLocked) return;
    const anchor = this.drawingState.step === 2 ? this.drawingState.p1 : null;
    const point = this.resolvePoint(chartEngine, clientX, clientY, event, anchor);
    if (!point) return;

    if (this.drawingState.step === 3) {
      if (this.drawingState.type === 'curve') {
        const { p1, p2 } = this.drawingState;
        chartEngine.drawings = chartEngine.drawings.filter(d => !d.isTemp);
        chartEngine.drawings.push({ ...DrawingModel.defaults('curve'), id: 'temp', isTemp: true, type: 'curve', p1, p2, p3: point });
        chartEngine.renderDrawings();
        return;
      }
      const [p1, p2] = this.drawingState.points;
      chartEngine.drawings = chartEngine.drawings.filter(d => !d.isTemp);
      chartEngine.drawings.push({ id: 'temp', isTemp: true, type: 'position', p1, p2: p2 || point, p3: point, ...DrawingModel.defaults('position') });
      chartEngine.renderDrawings();
      return;
    }

    chartEngine.drawings = chartEngine.drawings.filter(d => !d.isTemp);
    chartEngine.drawings.push({
      ...DrawingModel.defaults(this.activeTool),
      id: 'temp',
      isTemp: true,
      type: this.activeTool,
      p1: this.drawingState.p1,
      p2: point
    });
    chartEngine.renderDrawings();
  }

  bindChart(chartEngine) {
    const container = chartEngine.container;
    this.editor.bind(chartEngine);
    this.loadDrawings(chartEngine);
    this.bindMagnetCrosshair(chartEngine);
    this.bindBrush(chartEngine);
    this.bindMeasure(chartEngine);

    container.addEventListener('click', (e) => {
      if (typeof window !== 'undefined' && window.QT_IOS_MOBILE && this.activeTool !== 'crosshair' && this.activeTool !== 'brush' && !e._ttTouchSynth) return;
      if (e.target.closest('button, input, select, .indicator-tables') || this.activeTool === 'crosshair' || this.activeTool==='brush' || this.activeTool==='measure' || this.drawingsLocked) return;
      if (this.drawingState?.chart !== chartEngine) this.drawingState = null;

      const anchor = this.drawingState?.step === 2 ? this.drawingState.p1 : null;
      const reticlePt = e._ttTouchSynth && Number.isFinite(e._ttReticlePoint?.time) && Number.isFinite(e._ttReticlePoint?.price)
        ? { time: e._ttReticlePoint.time, price: e._ttReticlePoint.price }
        : null;
      const point = reticlePt || this.resolvePoint(chartEngine, e.clientX, e.clientY, e, anchor);
      if (!point) return;
      const { time, price } = point;

      // Horizontal Line: 1-click drop
      if (this.activeTool === 'hline') {
        chartEngine.drawings.push({
          ...DrawingModel.defaults('hline'),
          id: 'draw_' + Date.now(),
          type: 'hline',
          p1: { time, price }
        });
        this.saveDrawings(chartEngine);
        chartEngine.renderDrawings();
        this.finishDrawingTool();
        return;
      }

      // Horizontal Ray: 1-click drop
      if (this.activeTool === 'hray') {
        const d = {
          ...DrawingModel.defaults('hray'),
          id: 'draw_' + Date.now(),
          type: 'hray',
          p1: { time, price }
        };
        chartEngine.drawings.push(d);
        this.saveDrawings(chartEngine);
        chartEngine.renderDrawings();
        this.finishDrawingTool();
        this.editor.select(chartEngine, d);
        return;
      }

      // Vertical Line: 1-click drop
      if (this.activeTool === 'vline') {
        chartEngine.drawings.push({
          ...DrawingModel.defaults('vline'),
          id: 'draw_' + Date.now(),
          type: 'vline',
          p1: { time, price }
        });
        this.saveDrawings(chartEngine);
        chartEngine.renderDrawings();
        this.finishDrawingTool();
        return;
      }

      if (this.activeTool === 'text') {
        const note = { ...DrawingModel.defaults('text'), id: crypto.randomUUID(), type: 'text', p1: { time, price }, text: 'Text' };
        chartEngine.drawings.push(note); this.saveDrawings(chartEngine);
        this.setTool('crosshair'); this.editor.select(chartEngine, note);
        if (typeof this.editor.editInline === 'function') this.editor.editInline(chartEngine, note, true);
        else this.editor.open('text');
        return;
      }

      if(this.activeTool==='position'||this.activeTool==='short_position'){
        const idx=DrawingModel.logicalIndex(chartEngine,time)??0;
        const rightTime=DrawingModel.timeAt(chartEngine,idx+12)||time+(chartEngine.tfSeconds||60)*12;
        const vis=chartEngine.chart?.timeScale?.().getVisibleLogicalRange?.();
        const from=Math.max(0,Math.floor(vis?.from??0)),to=Math.min((chartEngine.bars?.length||1)-1,Math.ceil(vis?.to??((chartEngine.bars?.length||1)-1)));
        let hi=-Infinity,lo=Infinity;
        for(let i=from;i<=to;i++){const b=chartEngine.bars?.[i];if(b){if(b.high>hi)hi=b.high;if(b.low<lo)lo=b.low;}}
        const span=Number.isFinite(hi)&&Number.isFinite(lo)&&hi>lo?(hi-lo)*0.12:Math.max(Math.abs(price)*0.002,(chartEngine.metadata?.tickSize||0.25)*20);
        const tick=chartEngine.metadata?.tickSize;
        const snapTick=v=>Number.isFinite(tick)&&tick>0?Math.round(v/tick)*tick:v;
        const isShort=this.activeTool==='short_position'||this.positionSide==='short';
        const p1={time,price};
        const p2={time:rightTime,price:snapTick(isShort?price-span*2:price+span*2)};
        const p3={time:rightTime,price:snapTick(isShort?price+span:price-span)};
        const newDrawing={...DrawingModel.defaults(isShort?'short_position':'position',isShort?'short':'long'),id:crypto.randomUUID(),type:'position',p1,p2,p3,side:isShort?'short':'long'};
        chartEngine.drawings=chartEngine.drawings.filter(d=>!d.isTemp);
        chartEngine.drawings.push(newDrawing);
        this.saveDrawings(chartEngine);
        this.drawingState=null;
        this.finishDrawingTool();
        this.editor.select(chartEngine,newDrawing);
        chartEngine.renderDrawings();
        return;
      }

      // 2-point tools (line, box, fib, position, measure) and 3-point Curve
      if (!this.drawingState) {
        this.drawingState = {
          step: 2,
          chart: chartEngine,
          p1: { time, price }
        };
      } else if (this.drawingState.step === 2 && this.activeTool === 'curve') {
        this.drawingState = {
          step: 3,
          chart: chartEngine,
          type: 'curve',
          p1: this.drawingState.p1,
          p2: { time, price }
        };
        this.updatePreview(chartEngine, e.clientX, e.clientY, e);
      } else if (this.drawingState.step === 3 && this.drawingState.type === 'curve') {
        const newDrawing = {
          id: 'draw_' + Date.now(),
          type: 'curve',
          p1: this.drawingState.p1,
          p2: this.drawingState.p2,
          p3: { time, price },
          ...DrawingModel.defaults('curve')
        };

        chartEngine.drawings = chartEngine.drawings.filter(d => !d.isTemp);
        chartEngine.drawings.push(newDrawing);
        this.saveDrawings(chartEngine);

        this.drawingState = null;
        this.lastPointer = null;
        this.finishDrawingTool();
        this.editor.select(chartEngine, newDrawing);
        chartEngine.renderDrawings();
      } else if (this.drawingState.step === 2) {
        const p2 = { time, price };
        const newDrawing = {
          id: 'draw_' + Date.now(),
          type: this.activeTool,
          p1: this.drawingState.p1,
          p2: p2,
          ...DrawingModel.defaults(this.activeTool)
        };

        chartEngine.drawings = chartEngine.drawings.filter(d => !d.isTemp);
        chartEngine.drawings.push(newDrawing);
        this.saveDrawings(chartEngine);

        this.drawingState = null;
        this.lastPointer = null;
        this.finishDrawingTool();
        this.editor.select(chartEngine, newDrawing);
        chartEngine.renderDrawings();
      }
    });

    container.addEventListener('mousemove', (e) => {
      if (typeof window !== 'undefined' && window.QT_IOS_MOBILE) return;
      if (!this.drawingState || this.drawingState.chart !== chartEngine || this.drawingsLocked) return;
      this.lastPointer = { chart: chartEngine, clientX: e.clientX, clientY: e.clientY, ctrlKey: e.ctrlKey, metaKey: e.metaKey };
      this.updatePreview(chartEngine, e.clientX, e.clientY, e);
    });
  }

  bindBrush(chart){
    const node=chart.container;let stroke;
    const activeTouches=new Set();
    const isMob=()=>typeof window!=='undefined'&&Boolean(window.QT_IOS_MOBILE);
    const finish=(event,cancel=false)=>{
      if(!stroke)return;const current=stroke;stroke=null;
      chart.drawings=chart.drawings.filter(d=>d!==current.drawing);
      try{if(node.hasPointerCapture?.(current.pointer))node.releasePointerCapture(current.pointer);}catch{}
      if(!cancel&&current.drawing.points.length>1&&current.symbol===chart.symbol){
        const d=current.drawing;delete d.isTemp;chart.drawings.push(d);this.saveDrawings(chart);this.finishDrawingTool();if(this.activeTool==='crosshair')this.editor.select(chart,d);
      }
      if(isMob()){
        const restore=this.activeTool==='crosshair'?true:current.scroll;
        chart.chart.applyOptions({handleScroll:{pressedMouseMove:restore,horzTouchDrag:restore,vertTouchDrag:restore}});
      }else{
        chart.chart.applyOptions({handleScroll:{pressedMouseMove:current.scroll}});
      }
      chart.renderDrawings();
    };
    (this._brushCancels ||= []).push(() => finish(null, true));
    let lastDownPid=null,lastDownAt=0;
    node.addEventListener('touchstart',event=>{
      if(event.touches?.length===1){
        const now=typeof performance!=='undefined'?performance.now():Date.now();
        if(now-lastDownAt<50&&lastDownPid!=null){activeTouches.clear();activeTouches.add(lastDownPid);}
        else if(!stroke)activeTouches.clear();
      }else if(event.touches?.length>=2&&stroke){
        finish(event,true);
      }
    },{passive:true,capture:true});
    node.addEventListener('touchend',event=>{if(event.touches?.length===0)activeTouches.clear();},{passive:true,capture:true});
    node.addEventListener('touchcancel',event=>{if(event.touches?.length===0)activeTouches.clear();},{passive:true,capture:true});
    node.addEventListener('pointerdown',event=>{
      if(event.pointerType==='touch'){
        lastDownPid=event.pointerId;
        lastDownAt=typeof performance!=='undefined'?performance.now():Date.now();
        activeTouches.add(event.pointerId);
        if(activeTouches.size>=2||(stroke&&stroke.pointer!==event.pointerId)){
          if(stroke)finish(event,true);
          return;
        }
      }
      if(this.activeTool!=='brush'||this.drawingsLocked||event.button!==0||event.target.closest('button,input,select,.indicator-tables'))return;
      const r=node.getBoundingClientRect(),x=event.clientX-r.left,y=event.clientY-r.top;
      if(x<0||x>=node.clientWidth-(chart.chart.priceScale('right').width()||65)||y<0||y>=chart.plotBottom)return;
      const p=DrawingModel.fromPixel(chart,x,y,true);if(!p)return;
      event.preventDefault();event.stopImmediatePropagation();node.dispatchEvent(new CustomEvent('chart-activate'));
      const d={...DrawingModel.defaults('brush'),type:'brush',id:crypto.randomUUID(),isTemp:true,p1:{...p},points:[p]};
      stroke={drawing:d,pointer:event.pointerId,symbol:chart.symbol,x,y,scroll:chart.chart.options().handleScroll.pressedMouseMove};chart.drawings.push(d);
      if(isMob())chart.chart.applyOptions({handleScroll:{pressedMouseMove:false,horzTouchDrag:false,vertTouchDrag:false}});
      else chart.chart.applyOptions({handleScroll:{pressedMouseMove:false}});
      try{node.setPointerCapture?.(event.pointerId);}catch{}
    },true);
    node.addEventListener('pointermove',event=>{
      if(!stroke)return;
      if(event.pointerId!=null&&stroke.pointer!=null&&event.pointerId!==stroke.pointer)return;
      if(activeTouches.size>=2||this.activeTool!=='brush'||this.drawingsLocked||stroke.symbol!==chart.symbol)return finish(event,true);
      event.preventDefault();event.stopImmediatePropagation();const r=node.getBoundingClientRect(),x=event.clientX-r.left,y=event.clientY-r.top;
      if(x<0||x>=node.clientWidth-(chart.chart.priceScale('right').width()||65)||y<0||y>=chart.plotBottom||Math.hypot(x-stroke.x,y-stroke.y)<2||stroke.drawing.points.length>=8192)return;
      const p=DrawingModel.fromPixel(chart,x,y,true);if(!p)return;stroke.drawing.points.push(p);stroke.x=x;stroke.y=y;chart.renderDrawings();
    },true);
    node.addEventListener('pointerup',event=>{
      if(event.pointerType==='touch')activeTouches.delete(event.pointerId);
      if(!stroke)return;
      if(event.pointerId!=null&&stroke.pointer!=null&&event.pointerId!==stroke.pointer)return;
      event.preventDefault();event.stopImmediatePropagation();finish(event);
    },true);
    node.addEventListener('pointercancel',event=>{
      if(event?.pointerType==='touch')activeTouches.delete(event.pointerId);
      if(!stroke)return;
      if(event?.pointerId!=null&&stroke.pointer!=null&&event.pointerId!==stroke.pointer)return;
      finish(event,true);
    },true);
    node.addEventListener('lostpointercapture',event=>{
      if(!stroke)return;
      if(event?.pointerId!=null&&stroke.pointer!=null&&event.pointerId!==stroke.pointer)return;
      finish(event,true);
    },true);
    if(typeof window!=='undefined'){
      const clearGlobalTouch=ev=>{if(ev?.pointerType==='touch')activeTouches.delete(ev.pointerId);};
      window.addEventListener('pointerup',clearGlobalTouch,true);
      window.addEventListener('pointercancel',clearGlobalTouch,true);
      window.addEventListener('blur',event=>{activeTouches.clear();finish(event,true);});
    }
    document.addEventListener('keydown',event=>{if(event.key==='Escape'){activeTouches.clear();finish(event,true);}});
  }

  clearMeasure() {
    const s = this.measureSession;
    if (!s) return;
    this.measureSession = null;
    if (s.scroll != null) s.chart.chart.applyOptions({ handleScroll: { pressedMouseMove: s.scroll } });
    try {
      if (s.pointerId != null && s.chart.container.hasPointerCapture?.(s.pointerId)) {
        s.chart.container.releasePointerCapture(s.pointerId);
      }
    } catch {}
    s.chart.drawings = (s.chart.drawings || []).filter(d => d.id !== 'temp_measure');
    s.chart.renderDrawings();
  }

  bindMeasure(chart) {
    const node = chart.container;
    const inPlot = (clientX, clientY) => {
      const r = node.getBoundingClientRect(), x = clientX - r.left, y = clientY - r.top;
      return x >= 0 && x < node.clientWidth - (chart.chart.priceScale('right').width() || 65) && y >= 0 && y < chart.plotBottom;
    };
    const renderMeasure = (p1, p2) => {
      chart.drawings = (chart.drawings || []).filter(d => d.id !== 'temp_measure');
      chart.drawings.push({ ...DrawingModel.defaults('measure'), id: 'temp_measure', isTemp: true, type: 'measure', p1, p2 });
      chart.renderDrawings();
    };
    node.addEventListener('pointerdown', e => {
      if (typeof window !== 'undefined' && window.QT_IOS_MOBILE) return;
      if (e.button !== 0 || this.drawingsLocked || e.target.closest('button, input, select, .indicator-tables, .drawing-toolbar')) return;
      if (this.measureSession?.phase === 'locked') {
        this.clearMeasure();
        if (this.activeTool === 'measure' && !e.shiftKey) {
          this.finishDrawingTool();
          return;
        }
        if (!e.shiftKey && this.activeTool !== 'measure') return;
      }
      if (this.measureSession?.phase === 'aiming' && this.measureSession.chart === chart) {
        const p2 = this.resolvePoint(chart, e.clientX, e.clientY, e);
        if (p2) { this.measureSession.p2 = p2; renderMeasure(this.measureSession.p1, p2); }
        this.measureSession.phase = 'locked';
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      const isShiftMeasure = e.shiftKey && !this.drawingState && (this.activeTool === 'crosshair' || this.activeTool === 'measure');
      if (!isShiftMeasure && this.activeTool !== 'measure') return;
      if (!inPlot(e.clientX, e.clientY)) return;
      const p1 = this.resolvePoint(chart, e.clientX, e.clientY, e);
      if (!p1) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      node.dispatchEvent(new CustomEvent('chart-activate'));
      const scroll = chart.chart.options().handleScroll.pressedMouseMove;
      chart.chart.applyOptions({ handleScroll: { pressedMouseMove: false } });
      try { node.setPointerCapture?.(e.pointerId); } catch {}
      this.measureSession = { chart, p1, p2: p1, startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, scroll, phase: 'dragging', moved: false };
      renderMeasure(p1, p1);
    }, true);

    node.addEventListener('pointermove', e => {
      if (typeof window !== 'undefined' && window.QT_IOS_MOBILE) return;
      const s = this.measureSession;
      if (!s || s.chart !== chart || (s.phase !== 'dragging' && s.phase !== 'aiming')) return;
      if (s.phase === 'dragging' && Math.hypot(e.clientX - s.startX, e.clientY - s.startY) >= 4) s.moved = true;
      const p2 = this.resolvePoint(chart, e.clientX, e.clientY, e);
      if (!p2) return;
      s.p2 = p2;
      renderMeasure(s.p1, p2);
    }, true);

    const endDrag = e => {
      if (typeof window !== 'undefined' && window.QT_IOS_MOBILE) return;
      const s = this.measureSession;
      if (!s || s.chart !== chart || s.phase !== 'dragging') return;
      if (s.scroll != null) chart.chart.applyOptions({ handleScroll: { pressedMouseMove: s.scroll } });
      s.scroll = null;
      try { if (s.pointerId != null && node.hasPointerCapture?.(s.pointerId)) node.releasePointerCapture(s.pointerId); } catch {}
      s.pointerId = null;
      s.phase = s.moved ? 'locked' : 'aiming';
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    node.addEventListener('pointerup', endDrag, true);
    node.addEventListener('pointercancel', () => {
      if (typeof window !== 'undefined' && window.QT_IOS_MOBILE) return;
      this.clearMeasure();
    }, true);
  }

  initHotkeys() {
    document.addEventListener('pointerdown', e => {
      if (this.measureSession?.phase !== 'locked') return;
      if (this.measureSession.chart.container.contains(e.target)) return;
      this.clearMeasure();
      if (this.activeTool === 'measure') this.setTool('crosshair');
    }, true);
    window.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea, select, [contenteditable]')) return;
      const chart = window.currentActiveChart;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (k === 'z' || (k === 'y' && !e.shiftKey)) && chart && !this.drawingsLocked) {
        const isRedo = k === 'y' || e.shiftKey;
        const sKey = this.storageKey(chart);
        const canStep = isRedo ? (this.redoStacks.get(sKey)?.length > 0) : ((this.undoStacks.get(sKey)?.length || 0) > 1);
        if (canStep) { e.preventDefault(); e.stopPropagation(); this.historyStep(chart, isRedo); return; }
      }
      if (e.key === 'Escape') {
        if (this.measureSession || this.drawingState || this.activeTool !== 'crosshair') {
          this.cancelActiveDrawing();
        }
      }
    });
    for (const type of ['keydown', 'keyup']) {
      window.addEventListener(type, (e) => {
        if (e.key !== 'Shift' || (type === 'keydown' && e.repeat) || !this.drawingState || (this.activeTool !== 'line' && this.activeTool !== 'ray') || this.lastPointer?.chart !== this.drawingState.chart) return;
        this.updatePreview(this.lastPointer.chart, this.lastPointer.clientX, this.lastPointer.clientY, {
          ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: type === 'keydown' || e.shiftKey
        });
      });
    }
  }

  saveDrawings(chartEngine) {
    const valid = chartEngine.drawings.filter(d => !d.isTemp);
    const key = this.storageKey(chartEngine);
    const encoded = JSON.stringify(valid);
    const stack = this.undoStacks.get(key) || ['[]'];
    if (stack.at(-1) !== encoded) { stack.push(encoded); if (stack.length > 100) stack.shift(); this.undoStacks.set(key, stack); this.redoStacks.set(key, []); }
    Workspace.write(key, valid);
  }

  storageKey(chart) { return 'drawings_' + chart.id + '_' + chart.symbol; }

  historyStep(chart, redo) {
    const key = this.storageKey(chart);
    const stack = this.undoStacks.get(key) || ['[]'];
    const future = this.redoStacks.get(key) || [];
    if (redo && future.length) stack.push(future.pop());
    else if (!redo && stack.length > 1) future.push(stack.pop());
    else return;
    chart.drawings = JSON.parse(stack.at(-1));
    this.undoStacks.set(key, stack); this.redoStacks.set(key, future);
    Workspace.write(key, chart.drawings);
    this.editor?.closeInline?.(false);
    if (this.editor?.selection?.chart === chart) {
      this.editor.drawing ? this.editor.updateToolbar() : this.editor.clear();
    }
    chart.renderDrawings();
  }

  loadDrawings(chartEngine) {
    const key = this.storageKey(chartEngine);
    const legacy = Workspace.read('drawings_' + chartEngine.symbol, []);
    const values = Workspace.read(key, legacy);
    chartEngine.drawings = Array.isArray(values) ? values.filter(d => d && d.p1 && Number.isFinite(d.p1.time) && Number.isFinite(d.p1.price) && !d.isTemp) : [];
    this.undoStacks.set(key, [JSON.stringify(chartEngine.drawings)]);
    this.redoStacks.set(key, []);
    chartEngine.renderDrawings();
  }
}


/* Label hover is forwarded to its form control by browsers; use the actual pointer target. */
(()=>{
 const isIosMob=()=>Boolean((typeof window!=='undefined'&&window.QT_IOS_MOBILE)||(typeof document!=='undefined'&&document.documentElement?.classList?.contains?.('qt-ios-mobile')));
 if(isIosMob())return;
 const scope='#settings-modal,#qt-settings-modal';
 const controls='button,input,select,textarea,.qt-number-field';
 let active=null;
 function update(target){
  if(isIosMob())return;
  const control=target instanceof Element?target.closest(controls):null;
  const row=control?.closest(scope)?control.closest('.chart-setting-row,.setting-row'):null;
  if(active===row)return;
  active?.classList.remove('settings-control-hover');active=row;
  active?.classList.add('settings-control-hover');
 }
 document.addEventListener('pointerover',event=>update(event.target),true);
 document.addEventListener('pointerout',event=>update(event.relatedTarget),true);
 window.addEventListener('blur',()=>update(null));
})();

/* Descriptive labels are not editing hit targets; only the actual control activates. */
document.addEventListener('click',event=>{
 if((typeof window!=='undefined'&&window.QT_IOS_MOBILE)||(typeof document!=='undefined'&&document.documentElement?.classList?.contains?.('qt-ios-mobile')))return;
 const target=event.target;
 if(!(target instanceof Element)||!target.closest('#settings-modal,#qt-settings-modal,#drawing-settings,.indicator-settings-modal'))return;
 if(target.closest('button,input,select,textarea,a'))return;
 if(target.closest('label'))event.preventDefault();
},true);


/* Panels may leave the viewport, but their drag header stays reachable. */
(()=>{
 function constrainHeader(rect,dx,dy,width,height){
  const gap=8,grip=Math.min(160,rect.width,Math.max(24,width-2*gap));
  const headerHeight=Math.min(rect.height,Math.max(24,height-2*gap));
  return {
   x:Math.max(gap+grip-rect.right,Math.min(width-gap-grip-rect.left,dx)),
   y:Math.max(gap-rect.top,Math.min(height-gap-headerHeight-rect.top,dy))
  };
 }
 if(typeof document==='undefined'){if(typeof module!=='undefined')module.exports={constrainHeader};return;}

 const panels='#settings-modal .chart-settings-dialog,#qt-settings-modal .chart-settings-dialog,#drawing-settings .drawing-dialog,.indicator-settings-modal .indicator-settings-dialog,#desktop-panel,.companion-panel:not(.music-mini)';
 const interactive='button,input,select,textarea,a,summary,[role=tab],[contenteditable=true]';
 const positions=new Map(),closingTimers=new Map();let drag=null;
 function hit(target){
  if(!(target instanceof Element)||target.closest(interactive))return null;
  const header=target.closest('.modal-header,.desktop-panel-header,.companion-panel > header');
  const panel=header?.closest(panels);return panel?{header,panel}:null;
 }
 function zoom(panel){let value=1;for(let e=panel;e;e=e.parentElement)value*=parseFloat(getComputedStyle(e).zoom)||1;return value;}
 function apply(panel,state){panel.style.setProperty('translate',`${state.x/zoom(panel)}px ${state.y/zoom(panel)}px`,'important');}
 function reset(panel){clearTimeout(closingTimers.get(panel));closingTimers.delete(panel);positions.delete(panel);panel.style.removeProperty('translate');panel.style.removeProperty('animation');panel.style.removeProperty('transition');panel.classList.remove('settings-panel-dragging');}
 function end(){if(!drag)return;const old=drag;drag=null;old.panel.classList.remove('settings-panel-dragging');old.panel.style.removeProperty('transition');if(old.header.hasPointerCapture(old.id))old.header.releasePointerCapture(old.id);}
 document.addEventListener('pointerdown',event=>{
  if(event.button!==0)return;const target=hit(event.target);if(!target)return;
  if(typeof TerminalSettingsPanels!=='undefined')TerminalSettingsPanels.dismissMenus();
  const {panel,header}=target,state=positions.get(panel)||{x:0,y:0};
  panel.style.setProperty('animation','none','important');panel.style.setProperty('transition','none','important');
  positions.set(panel,state);drag={panel,header,id:event.pointerId,x:event.clientX,y:event.clientY,startX:state.x,startY:state.y,headerRect:header.getBoundingClientRect()};
  panel.classList.add('settings-panel-dragging');header.setPointerCapture(event.pointerId);event.preventDefault();event.stopPropagation();
 });
 document.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const delta=constrainHeader(drag.headerRect,event.clientX-drag.x,event.clientY-drag.y,innerWidth,innerHeight);
  const state={x:drag.startX+delta.x,y:drag.startY+delta.y};
  positions.set(drag.panel,state);apply(drag.panel,state);event.preventDefault();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,event=>{if(drag&&event.pointerId===drag.id)end();});
 document.addEventListener('dblclick',event=>{const target=hit(event.target);if(target){end();reset(target.panel);event.preventDefault();}});
 window.addEventListener('blur',end);
 window.addEventListener('resize',()=>{
  end();
  for(const [panel,state] of positions){
   const header=panel.querySelector('.modal-header,.desktop-panel-header')||(panel.matches('.companion-panel')?panel.querySelector('header'):null);
   if(!header)continue;
   const delta=constrainHeader(header.getBoundingClientRect(),0,0,innerWidth,innerHeight);
   const next={x:state.x+delta.x,y:state.y+delta.y};positions.set(panel,next);apply(panel,next);
  }
 });
 new MutationObserver(()=>{
  for(const panel of positions.keys()){
   const root=panel.closest('.modal')||panel;
   const open=panel.isConnected&&!root.hidden&&(root.matches('.modal')?root.classList.contains('show'):root.matches('.companion-panel')?root.classList.contains('open'):true);
   if(open){
    clearTimeout(closingTimers.get(panel));closingTimers.delete(panel);
   }else if(!closingTimers.has(panel)){
    if(drag?.panel===panel)end();
    // Discrete display/visibility transitions keep the closed sheet painted.
    // Retain its drag offset until that exit has finished, including rapid reopen.
    let duration=0;
    for(const element of [root,panel]){
     const style=getComputedStyle(element);
     const times=value=>value.split(',').map(v=>parseFloat(v)*(v.trim().endsWith('ms')?1:1000)||0);
     const durations=times(style.transitionDuration),delays=times(style.transitionDelay);
     durations.forEach((value,i)=>{duration=Math.max(duration,value+delays[i%delays.length]);});
    }
    closingTimers.set(panel,setTimeout(()=>{
     closingTimers.delete(panel);
     const stillOpen=panel.isConnected&&!root.hidden&&(root.matches('.modal')?root.classList.contains('show'):root.matches('.companion-panel')?root.classList.contains('open'):true);
     if(!stillOpen)reset(panel);
    },duration+50));
   }
  }
 }).observe(document.querySelector('qt-body')||document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});
})();


/* Shared visual settings. Native inputs keep their values, listeners and persistence. */
(() => {
 'use strict';
 const scope='#settings-modal,#qt-settings-modal,#drawing-settings,.indicator-settings-modal';
 const releaseRanges=()=>document.querySelectorAll('.range-dragging').forEach(input=>input.classList.remove('range-dragging'));
 for(const event of ['pointerup','pointercancel','blur'])addEventListener(event,releaseRanges);
 document.addEventListener('terminal-settings-dismiss',releaseRanges);
 const escape=text=>String(text).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const svg=(body,w=100,h=32)=>`<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="none" aria-hidden="true">${body}</svg>`;
 const line=(style,width=1.6)=>{
  const pattern=style==='dot'?'1.3 8.7':style==='dash'?'12 8':'84 0';
  return svg(`<path class="settings-line-preview" d="M8 16H92" stroke="currentColor" stroke-width="${style==='dot'?1.3:width}" stroke-linecap="butt" stroke-dasharray="${pattern}"/>`);
 };
 const sizeMap={tiny:9,small:12,normal:15,large:19,huge:23,auto:15};
 const previewAnimations=new WeakMap();
 const renderedPreviews=new WeakMap();
 const numberValues=new WeakMap();
 const selectedValues=new WeakMap(),reelAnimations=new WeakMap(),nanoAnimations=new WeakMap(),controlAnimations=new WeakMap();
 const pendingFits=new Set();let fitFrame=0;
 function readValueFont(select){const s=getComputedStyle(select);return {fontSize:s.fontSize,fontWeight:s.fontWeight,letterSpacing:s.letterSpacing};}
 function writeValueFont(select,font){const overlay=select.parentElement.querySelector('.settings-selected-preview');if(!overlay)return;overlay.style.setProperty('--settings-value-size',font.fontSize);overlay.style.setProperty('--settings-value-weight',font.fontWeight);overlay.style.fontSize=font.fontSize;overlay.style.fontWeight=font.fontWeight;overlay.style.letterSpacing=font.letterSpacing;}
 function queueControlFit(select){
  pendingFits.add(select);if(fitFrame)return;
  fitFrame=requestAnimationFrame(()=>{
   fitFrame=0;const controls=[...pendingFits].filter(s=>s.isConnected);pendingFits.clear();
   const fonts=controls.map(readValueFont);
   controls.forEach((s,i)=>writeValueFont(s,fonts[i]));
   requestAnimationFrame(()=>{const commits=controls.filter(s=>s.isConnected).map(s=>fitControl(s,true));commits.forEach(commit=>commit?.());});
  });
 }
 function reducedMotion(){
  return Boolean((document.querySelector('qt-body')||document.body)?.classList.contains('reduce-motion'));
 }
 function animatePreview(element,frames,duration=260){
  previewAnimations.get(element)?.cancel();
  if(reducedMotion()||!element.animate)return;
  const animation=element.animate(frames,{duration,easing:'cubic-bezier(.22,1,.36,1)'});
  previewAnimations.set(element,animation);
 }

 function info(select){
  const key=select.dataset.inputKey||select.dataset.setting||select.dataset.field||select.id||'';
  const words=[...select.options].filter(o=>!o.hidden).map(o=>o.textContent.trim());
  const label=select.getAttribute('aria-label')||select.closest('.chart-setting-row,.setting-row,.indi-input-row')?.textContent||key;
  if(words.length>3&&words.some(v=>v.includes('America/'))&&words.some(v=>v.includes('Asia/')))return {kind:'timezone',key,label};
  if(key==='extend'||words.some(v=>v==='Extend both'))return {kind:'extend',key,label};
  if(select.classList.contains('settings-asset-select'))return {kind:'asset',key,label};
  if(key==='m1Timing'||words.some(v=>v.includes('Mid / Close')))return {kind:'timing',key,label};
  if(select.classList.contains('chart-line-style')||(words.length>=2&&words.every(v=>/^(Solid|Dotted|Dashed|[━┄·]+)$/i.test(v))))return {kind:'line',key,label};
  if(words.length>1&&words.every(v=>Object.hasOwn(sizeMap,v.toLowerCase())))return {kind:/psp|marker/i.test(key+label)?'markerSize':'size',key,label};
  if(words.length&&words.every(v=>/^[●✦▲▼♦♟]$/.test(v)))return {kind:'shape',key,label};
  if(words.length>1&&words.every(v=>/^(Left|Mid|Right|Above|On line|Below)$/i.test(v)))return {kind:'labelPosition',key,label};
  if(key==='watermarkPosition')return {kind:'watermark',key,label};
  if(key==='cycPos'||words.some(v=>/^top_right$/.test(v)))return {kind:'position',key,label};
  return words.length>1?{kind:'text',key,label}:null;
 }
 function preview(select,option){
  const meta=info(select);if(!meta)return null;
  const v=option.value,t=option.label||option.textContent;
  if(meta.kind==='text')return `<span class="visual-value-text">${escape(t)}</span>`;
  if(meta.kind==='timezone'){
   const parts=new Intl.DateTimeFormat('en-US',{timeZone:v,timeZoneName:'shortOffset'}).formatToParts(new Date());
   const offset=parts.find(p=>p.type==='timeZoneName')?.value?.replace('GMT','UTC')||'UTC';
   const city=v==='UTC'?'Universal time':v.split('/').pop().replaceAll('_',' ');
   return svg('<circle cx="32" cy="16" r="13" stroke="currentColor" opacity=".45"/><ellipse cx="32" cy="16" rx="6" ry="13" stroke="currentColor" opacity=".3"/><path d="M19 16h26M22 9h20M22 23h20" stroke="currentColor" opacity=".3"/><path d="M32 3v26" stroke="var(--accent)" stroke-width="2"/><circle cx="32" cy="16" r="3" fill="var(--accent)"/>',64,32).replace('viewBox="0 0 64 32"','viewBox="16 0 32 32"')+`<span class="visual-caption"><span>${escape(city)}</span><small>${escape(offset)}</small></span>`;
  }
  if(meta.kind==='extend'){
   const left=v==='left'||v==='both',right=v==='right'||v==='both';
   return svg(`<path d="M16 16h32" stroke="currentColor" stroke-width="2"/><circle cx="22" cy="16" r="2" fill="var(--accent)"/><circle cx="42" cy="16" r="2" fill="var(--accent)"/>${left?'<path d="M4 16h14M9 11l-5 5 5 5" stroke="var(--accent)"/>':''}${right?'<path d="M46 16h14M55 11l5 5-5 5" stroke="var(--accent)"/>':''}`,64,32)+`<span class="visual-caption">${escape(t)}</span>`;
  }
  if(meta.kind==='asset'){
   if(v==='AUTO')return '<span class="visual-caption">NQ1!</span>';
   const a=window.TerminalAssets?.info(v);
   return a?`<span class="visual-asset"><img src="${escape(a.icon)}" alt=""/><span>${escape(a.symbol)}</span></span>`:escape(t);
  }
  if(meta.kind==='line'){
   const numeric=select.classList.contains('chart-line-style');
   const style=numeric?(v==='1'?'dot':v==='2'?'dash':'solid'):/dott|·/.test(t.toLowerCase())?'dot':/dash|┄/.test(t.toLowerCase())?'dash':'solid';
   return line(style);
  }
  if(meta.kind==='size')return `<span class="visual-size" data-preview-size="${sizeMap[t.toLowerCase()]||15}">Aa</span><span class="visual-caption">${escape(t)}</span>`;
  if(meta.kind==='markerSize')return `<span class="visual-marker" data-preview-size="${sizeMap[t.toLowerCase()]||15}">●</span><span class="visual-caption">${escape(t)}</span>`;
  if(meta.kind==='shape'){
   const shapes={'●':'<circle cx="50" cy="16" r="6"/>','✦':'<path d="m50 5 3 8 9 3-9 3-3 8-3-8-9-3 9-3z"/>','▲':'<path d="m50 6 10 19H40z"/>','▼':'<path d="m50 26 10-19H40z"/>','♦':'<path d="m50 4 9 12-9 12-9-12z"/>','♟':'<circle cx="50" cy="9" r="4"/><path d="M46 14h8l2 11H44z"/>'};
   return svg(`<g fill="currentColor">${shapes[v]||shapes['●']}</g>`);
  }
  if(meta.kind==='timing'){
   const open=v.startsWith('Bar Open'),x=open?28:60;
   return svg(`<path d="M12 27H88M28 5V25M60 5V25" stroke="currentColor" opacity=".35"/><rect x="23" y="11" width="10" height="10" rx="1" stroke="currentColor"/><rect x="55" y="8" width="10" height="12" rx="1" stroke="currentColor"/><path d="M${x} 2V28" stroke="var(--accent)" stroke-width="2" stroke-dasharray="2 2"/><circle cx="${x}" cy="${open?21:14}" r="3" fill="var(--accent)"/>`)+`<span class="visual-caption">${open?'Open':'Mid / Close'}</span>`;
  }
  if(meta.kind==='labelPosition'){
   const horizontal=/^(Left|Mid|Right)$/i.test(v);
   const panel=select.closest(scope);
   const peerKey=meta.key==='trLblPos'?'trLblVert':meta.key==='trLblVert'?'trLblPos':null;
   const peer=peerKey?panel?.querySelector(`select[data-input-key="${peerKey}"]`):null;
   const horizontalValue=horizontal?v:peer?.value||'Mid';
   const verticalValue=horizontal?peer?.value||'Above':v;
   const x=horizontalValue==='Left'?12:horizontalValue==='Right'?62:37;
   const y=verticalValue==='Above'?2:verticalValue==='Below'?24:13;
   return svg(`<path d="M8 19H92" stroke="currentColor" opacity=".4"/><g class="to-preview-label" transform="translate(${x} ${y})"><rect width="27" height="12" rx="3" fill="var(--accent)"/><text x="13.5" y="8.6" fill="var(--accent-ink,#fff)" text-anchor="middle" font-family="var(--font-ui)" font-size="8" font-weight="600">TO</text></g>`,100,38);
  }
  if(meta.kind==='watermark'){
   const lower=v.toLowerCase(),left=lower.includes('left'),right=lower.includes('right');
   const x=left?11:right?97:54,y=lower.includes('top')?16:lower.includes('bottom')?45:31;
   const anchor=left?'start':right?'end':'middle';
   return svg(`<rect x="2" y="2" width="104" height="52" rx="6" fill="var(--bg)" stroke="currentColor" opacity=".45"/><path d="M8 39l16-12 12 6 14-15 14 9 15-8 20 15" stroke="currentColor" opacity=".2"/><text class="watermark-sample" transform="translate(${x} ${y})" x="0" y="0" text-anchor="${anchor}" fill="var(--accent)" font-size="10">Aa</text>`,108,56).replace('<svg ','<svg class="watermark-preview" ');
  }
  const normalized=v.toLowerCase().replaceAll(' ','_');
  const x=normalized.includes('left')?8:normalized.includes('right')?63:35.5;
  const y=normalized.includes('top')?6:normalized.includes('bottom')?26:16;
  const isTable=meta.key==='cycPos';
  return svg(`<rect x="3" y="2" width="94" height="42" rx="5" stroke="currentColor" opacity=".5"/><path d="M8 30l14-11 12 5 10-14 13 9 12-7 17 13" stroke="currentColor" opacity=".15"/>`+`<g class="settings-position-preview" transform="translate(${x} ${y})">${isTable?'<rect width="29" height="14" rx="2" fill="var(--accent)"/><path d="M0 4h29M14 0v14M0 9h29" stroke="var(--accent-ink,#fff)" opacity=".65"/>':'<text x="14" y="10" fill="var(--accent)" text-anchor="middle" font-size="9" font-weight="600">Aa</text>'}</g>`,100,46);
 }
 function optionLabel(select,option,label){
  const markup=preview(select,option);if(!markup)return false;
  label.classList.add('settings-option-visual');label.dataset.visualKind=info(select)?.kind||'';label.innerHTML=markup;return true;
 }
 window.TerminalSettingVisuals={optionLabel,preview};
 function enhanceSelect(select){
  if(select.hidden)return;
  const meta=info(select);if(!meta)return;
  if(!select.dataset.visualReady){
   select.dataset.visualReady='true';
   if(!select.getAttribute('aria-label'))select.setAttribute('aria-label',meta.label.trim().slice(0,100));
   const wrap=document.createElement('span');wrap.className='settings-visual-control';wrap.dataset.visualKind=meta.kind;
   wrap.style.setProperty('--settings-control-width','142px');
   select.before(wrap);wrap.append(select);
   const overlay=document.createElement('span');overlay.className='settings-selected-preview';overlay.setAttribute('aria-hidden','true');wrap.append(overlay);
   select.addEventListener('change',()=>{updateSelect(select,true);if(info(select)?.kind==='labelPosition')select.closest(scope)?.querySelectorAll('select').forEach(peer=>{if(peer!==select&&info(peer)?.kind==='labelPosition')updateSelect(peer,true);});});
  }
  updateSelect(select);
 }
 function updateSelect(select,changed=false){
  const previous=selectedValues.get(select),frame=select.closest('.settings-visual-control');
  const overlay=select.parentElement.querySelector('.settings-selected-preview');if(!overlay)return;
  const option=select.selectedOptions[0];
  const markup=option?preview(select,option):'';
  select.parentElement.classList.toggle('is-disabled',select.disabled);
  // A mutation elsewhere in the sheet must not remeasure every unchanged control.
  if(!changed&&previous===select.value&&renderedPreviews.get(overlay)===markup&&frame?.dataset.fitVisible==='true')return;
  const oldWidth=changed?(frame?.offsetWidth||0):0;
  if(changed)writeValueFont(select,readValueFont(select));
  const textNodes=el=>[...el.querySelectorAll('.visual-value-text,.visual-caption,.visual-asset>span,.visual-size')].flatMap(n=>n.classList.contains('visual-caption')&&n.children.length&&!n.dataset.nanoText?[...n.children]:[n]);
  const oldLabels=textNodes(overlay).map(n=>n.dataset.nanoText??n.textContent);
  // Finish existing character effects before changing labels or measuring a new value.
  if(changed||previous!==select.value)textNodes(overlay).forEach(node=>nanoAnimations.get(node)?.());
  if(renderedPreviews.get(overlay)!==markup){
   renderedPreviews.set(overlay,markup);
   const kind=info(select)?.kind;
   const currentLine=overlay.querySelector('.settings-line-preview');
   const current=overlay.querySelector('.to-preview-label');
   if(currentLine&&kind==='line'){
    const fresh=document.createElement('template');fresh.innerHTML=markup;
    const next=fresh.content.querySelector('.settings-line-preview');
    if(next)for(const attr of ['stroke-dasharray','stroke-width']){
     if(currentLine.getAttribute(attr)!==next.getAttribute(attr))currentLine.setAttribute(attr,next.getAttribute(attr));
    }
   }else if(kind==='size'||kind==='markerSize'){
    const sample=overlay.querySelector('.visual-size,.visual-marker');
    const fresh=document.createElement('template');fresh.innerHTML=markup;
    const next=fresh.content.querySelector('.visual-size,.visual-marker');
    if(sample&&next){
     const oldHeight=parseFloat(getComputedStyle(sample).fontSize)||15;
     previewAnimations.get(sample)?.cancel();
     sample.dataset.previewSize=next.dataset.previewSize;
     const newHeight=Number(next.dataset.previewSize)||15;
     if(oldHeight&&newHeight)animatePreview(sample,[{transform:`scale(${oldHeight/newHeight})`,opacity:.45},{transform:'scale(1)',opacity:1}],360);
     const caption=overlay.querySelector('.visual-caption');
     const nextCaption=fresh.content.querySelector('.visual-caption');
     if(caption&&nextCaption&&caption.textContent!==nextCaption.textContent){
      caption.textContent=nextCaption.textContent;

     }
    }else overlay.innerHTML=markup||'';
   }else if(kind==='watermark'&&overlay.querySelector('.watermark-sample')){
    const fresh=document.createElement('template');fresh.innerHTML=markup;
    const current=overlay.querySelector('.watermark-sample'),next=fresh.content.querySelector('.watermark-sample');
    if(next){current.setAttribute('transform',next.getAttribute('transform'));current.setAttribute('text-anchor',next.getAttribute('text-anchor'));}else overlay.innerHTML=markup||'';
   }else if(kind==='position'&&overlay.querySelector('.settings-position-preview')){
    const fresh=document.createElement('template');fresh.innerHTML=markup;
    const currentPosition=overlay.querySelector('.settings-position-preview');
    const next=fresh.content.querySelector('.settings-position-preview');
    if(next)currentPosition.setAttribute('transform',next.getAttribute('transform'));else overlay.innerHTML=markup||'';
   }else if(current&&kind==='labelPosition'){
    const fresh=document.createElement('template');fresh.innerHTML=markup;
    const next=fresh.content.querySelector('.to-preview-label');
    if(next)current.setAttribute('transform',next.getAttribute('transform'));else overlay.innerHTML=markup||'';
   }else{
    const wasRendered=overlay.childElementCount>0;
    overlay.innerHTML=markup||'';

   }
  }
  const disabled=select.disabled;select.parentElement.classList.toggle('is-disabled',disabled);
  const positionCaption=overlay.querySelector('.visual-position-caption');
  if(positionCaption)positionCaption.textContent=option?.label.replaceAll('_',' ')||'';
  select.title=option?.label||'';
  if(changed)fitControl(select);else queueControlFit(select);
  if(changed&&frame&&oldWidth&&!reducedMotion()){
   const nextWidth=parseFloat(frame.style.getPropertyValue('--settings-control-width'));
   controlAnimations.get(frame)?.cancel();
   if(nextWidth&&Math.abs(nextWidth-oldWidth)>1){
    // Commit layout once; counter-scale the preview while its frame expands.
    const ratio=oldWidth/nextWidth;
    frame.style.transformOrigin='right center';overlay.style.transformOrigin='right center';
    const animation=frame.animate([{transform:`scaleX(${ratio})`},{transform:'scaleX(1)'}],{duration:340,easing:'cubic-bezier(.215,.61,.355,1)'});
    overlay.animate([{transform:`scaleX(${1/ratio})`},{transform:'scaleX(1)'}],{duration:340,easing:'cubic-bezier(.215,.61,.355,1)'});
    controlAnimations.set(frame,animation);
    animation.finished.then(()=>{if(controlAnimations.get(frame)===animation)controlAnimations.delete(frame);},()=>{});
   }
  }
  selectedValues.set(select,select.value);
  if(changed&&previous!==undefined&&previous!==select.value){
   if(info(select)?.kind==='shape'){const picture=overlay.querySelector('svg');if(picture)animatePreview(picture,[{opacity:0,transform:'scale(.65) rotate(-12deg)'},{opacity:1,transform:'scale(1) rotate(0)'}],280);}
   if(isTimeframe(select))spinTimeframe(select,overlay,previous);
   else textNodes(overlay).forEach((node,i)=>nanoText(node,oldLabels[i],node.classList.contains('visual-size')));
  }
 }
 function isTimeframe(select){return [...select.options].filter(o=>/^(?:\d+[smhHDWM]|D|W|M)$/.test(o.label)).length>=3;}
 function nanoText(element,oldText,force=false){
  const next=element.textContent;nanoAnimations.get(element)?.();element.textContent=next;
  if(reducedMotion()||(typeof window!=='undefined'&&window.QT_IOS_MOBILE)||!oldText||(!force&&oldText===next))return;
  const chars=typeof Intl.Segmenter==='function'?[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(next)].map(s=>s.segment):Array.from(next);
  let frame=0,start;const nodes=[],glyphs='!<>_/#[]{}?*+';
  element.dataset.nanoText=next;element.classList.add('settings-glitch-text');element.setAttribute('aria-label',next);element.replaceChildren();
  chars.forEach((char,i)=>{const cell=document.createElement('span');cell.className='settings-glitch-char';cell.setAttribute('aria-hidden','true');const target=document.createElement('span');target.className='settings-glitch-target';target.textContent=char;target.style.opacity=char.trim()?'0':'1';const noise=document.createElement('span');noise.className='settings-glitch-noise';noise.textContent=char.trim()?glyphs[i%glyphs.length]:char;cell.append(target,noise);element.append(cell);nodes.push({target,noise,delay:(i*73)%190,duration:170+(i*31)%130,char});});
  const cleanup=()=>{cancelAnimationFrame(frame);element.textContent=next;delete element.dataset.nanoText;element.classList.remove('settings-glitch-text');element.removeAttribute('aria-label');nanoAnimations.delete(element);};
  function tick(time){if(reducedMotion()){cleanup();return;}start??=time;const elapsed=time-start;let active=false;nodes.forEach((n,i)=>{if(elapsed>=n.delay+n.duration){if(!n.done){n.target.style.opacity='1';n.noise.style.opacity='0';n.done=true;}}else{active=true;const glyph=elapsed<n.delay?(oldText[i]||n.char):glyphs[(Math.floor(elapsed/42)+i*3)%glyphs.length];if(n.noise.textContent!==glyph)n.noise.textContent=glyph;}});if(active)frame=requestAnimationFrame(tick);else cleanup();}
  nanoAnimations.set(element,cleanup);frame=requestAnimationFrame(tick);
 }
 function spinTimeframe(select,overlay,previous){
  reelAnimations.get(select)?.cancel();
  const options=[...select.options].filter(o=>!o.disabled&&!o.hidden);
  if(reducedMotion()||(typeof window!=='undefined'&&window.QT_IOS_MOBILE)||options.filter(o=>/^(?:\d+[smhHDWM]|D|W|M)$/.test(o.label)).length<3)return;
  const text=overlay.querySelector('.visual-value-text');if(!text)return;
  const start=Math.max(0,options.findIndex(o=>o.value===previous)),end=options.findIndex(o=>o.value===select.value);if(end<0)return;
  const steps=options.length*2+(end-start+options.length)%options.length;
  const viewport=document.createElement('span');viewport.className='settings-tf-reel';
  const track=document.createElement('span');track.className='settings-tf-track';
  for(let i=0;i<=steps;i++){const cell=document.createElement('span');cell.textContent=options[(start+i)%options.length].label;track.append(cell);}
  viewport.append(track);overlay.append(viewport);text.style.visibility='hidden';
  const animation=track.animate([{transform:'translateY(0)'},{transform:`translateY(${-steps*32}px)`}],{duration:850,easing:'cubic-bezier(.12,.65,.18,1)',fill:'forwards'});
  reelAnimations.set(select,animation);
  const cleanup=()=>{viewport.remove();text.style.visibility='';if(reelAnimations.get(select)===animation)reelAnimations.delete(select);};
  animation.onfinish=cleanup;animation.oncancel=cleanup;
 }
 function enhanceNumber(input){
  if(input.closest('.qt-number-field,.settings-number-field,.paper-qty-stepper')||input.dataset.numberReady)return;
  input.dataset.numberReady='true';
  const label=input.getAttribute('aria-label')||input.closest('.chart-setting-row,.setting-row,label')?.textContent.trim()||'value';
  const wrap=document.createElement('span');wrap.className='settings-number-field';
  input.before(wrap);wrap.append(input);
  const make=(delta)=>{
   const b=document.createElement('button');b.type='button';b.className='settings-number-step';b.setAttribute('aria-label',(delta<0?'Decrease ':'Increase ')+label);
   b.innerHTML=svg(`<path d="M4 8h8${delta>0?'M8 4v8':''}" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,16,16);
   b.onclick=()=>{
    const step=input.step==='any'?.1:(Number(input.step)||1),min=input.min===''?-Infinity:Number(input.min),max=input.max===''?Infinity:Number(input.max);
    input.value=String(Math.max(min,Math.min(max,Number(((Number(input.value)||0)+delta*step).toFixed(8)))));
    input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));sync();
   };return b;
  };
  const minus=make(-1),plus=make(1);wrap.prepend(minus);wrap.append(plus);
  const sync=()=>{minus.disabled=input.disabled||(input.min!==''&&Number(input.value)<=Number(input.min));plus.disabled=input.disabled||(input.max!==''&&Number(input.value)>=Number(input.max));};
  input.addEventListener('input',sync);input.addEventListener('change',sync);sync();
 }
 function decorateWidth(input){
  if(input.dataset.widthPreview)return;
  const row=input.closest('.chart-setting-row,.setting-row,label');
  if(!/width|thickness/i.test(row?.textContent||input.getAttribute('aria-label')||''))return;
  const wrap=input.closest('.qt-number-field,.settings-number-field');if(!wrap)return;
  input.dataset.widthPreview='true';wrap.classList.add('has-width-preview');
  const sample=document.createElement('span');sample.className='number-width-preview';sample.setAttribute('aria-hidden','true');wrap.append(sample);
  const update=()=>{sample.innerHTML=line('solid',Math.max(1,Math.min(6,Number(input.value)||1)));};input.addEventListener('input',update);update();
 }
 document.addEventListener('click',event=>{
  const button=event.target.closest?.('#qt-settings-modal .qt-timeframes button');
  if(!button||reducedMotion())return;
  previewAnimations.get(button)?.cancel();
  animatePreview(button,[{opacity:.6,transform:'scale(.97)'},{opacity:1,transform:'scale(1)'}],240);
 });
 function enhanceSound(button){
  if(button.dataset.soundReady)return;button.dataset.soundReady='true';
  const stoppable=button.dataset.previewDuration==='6000';
  const render=playing=>{
   const label=playing?(stoppable?'Stop sound':'Playing…'):'Test sound';
   button.innerHTML=svg(playing?'<path d="M4 3h10v10H4z" fill="currentColor"/>':'<path d="m5 3 8 5-8 5z" fill="currentColor"/>',18,16)+`<span>${label}</span>`;
   button.setAttribute('aria-label',playing?(stoppable?'Stop sound':'Playing test sound'):'Test sound');
   button.setAttribute('aria-busy',String(playing&&!stoppable));button.classList.toggle('is-playing',playing);
  };
  render(false);
  if(stoppable){
   new MutationObserver(()=>render(button.getAttribute('aria-pressed')==='true')).observe(button,{attributes:true,attributeFilter:['aria-pressed']});
  }else button.addEventListener('click',()=>{render(true);clearTimeout(button._soundTimer);button._soundTimer=setTimeout(()=>render(false),1400);});
 }
 function fitControl(select,deferWrite=false){
  if(select.hidden)return;
  const wrap=select.closest('.settings-visual-control');
  if(wrap){
   // Parked/closed controls have no measurable width; fit them when their sheet opens.
   if(wrap.getClientRects){wrap.dataset.fitVisible=String(!!wrap.getClientRects().length);if(wrap.dataset.fitVisible==='false')return;}
   const preview=wrap.querySelector('.settings-selected-preview');
   if(preview){
    const style=getComputedStyle(preview),border=getComputedStyle(wrap);
    const children=[...preview.children].filter(child=>!child.classList.contains('settings-tf-reel')&&getComputedStyle(child).display!=='none');
    // Layout widths reserve the finished letters; transformed samples and overlay glyphs cannot shrink the frame.
    const content=children.reduce((sum,child)=>sum+(child.offsetWidth??(parseFloat(getComputedStyle(child).width)||0)),0);
    const padding=(parseFloat(style.paddingLeft)||0)+(parseFloat(style.paddingRight)||0);
    const gap=(parseFloat(style.columnGap)||0)*Math.max(0,children.length-1);
    const edges=(parseFloat(border.borderLeftWidth)||0)+(parseFloat(border.borderRightWidth)||0);
  const width=Math.ceil(content+padding+gap+edges);
    const apply=()=>{if(width)wrap.style.setProperty('--settings-control-width',width+'px');wrap.style.setProperty('width','var(--settings-control-width,max-content)','important');wrap.style.setProperty('min-width','0','important');wrap.style.setProperty('flex','0 0 auto');};
    if(deferWrite)return apply;apply();return;
   }
   wrap.style.setProperty('width','var(--settings-control-width,max-content)','important');
   wrap.style.setProperty('min-width','0','important');
   wrap.style.setProperty('flex','0 0 auto');
   return;
  }
  const ctx=document.createElement('canvas').getContext('2d'),style=getComputedStyle(select);
  ctx.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  select.style.setProperty('width',Math.ceil(ctx.measureText(select.selectedOptions[0]?.label||'').width+36)+'px','important');
 }

 function enhanceRange(input){
  if(input.dataset.rangeMotionReady)return;input.dataset.rangeMotionReady='true';
  const update=()=>{const min=Number(input.min)||0,max=Number(input.max)||100;input.style.setProperty('--settings-range-progress',Math.max(0,Math.min(100,(Number(input.value)-min)/Math.max(1,max-min)*100))+'%');};
  input.addEventListener('input',()=>{update();if(reducedMotion())return;const output=input.parentElement.querySelector('output,.chart-range-value');if(output)animatePreview(output,[{transform:'translateY(-2px)',opacity:.7},{transform:'translateY(0)',opacity:1}],160);});
  input.addEventListener('pointerdown',()=>input.classList.add('range-dragging'));
  input.addEventListener('blur',()=>input.classList.remove('range-dragging'));update();
 }
 function fitNavigation(panel){
  for(const nav of panel.querySelectorAll('.chart-settings-nav')){
   nav.dataset.fitNav='true';
   const ctx=document.createElement('canvas').getContext('2d');
   for(const button of nav.querySelectorAll('button')){
    if(button.style.getPropertyValue('--tab-label-width'))continue;
    const label=button.querySelector('.chart-tab-label > span');if(!label)continue;
    ctx.font=getComputedStyle(button).font;
    button.style.setProperty('--tab-label-width',Math.ceil(ctx.measureText(label.textContent).width+10)+'px');
   }
  }
 }
 let scheduled=false;
 function scan(){
  scheduled=false;
  for(const panel of document.querySelectorAll(scope)){
   if(!panel.classList.contains('show'))continue;
   fitNavigation(panel);
   panel.querySelectorAll('input[type=range]').forEach(enhanceRange);
   panel.querySelectorAll('select').forEach(enhanceSelect);
   panel.querySelectorAll('input[type=number]').forEach(input=>{if(!numberValues.has(input))numberValues.set(input,input.value);enhanceNumber(input);decorateWidth(input);});
   panel.querySelectorAll('.chart-sound-preview').forEach(enhanceSound);
  }
 }
 function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(scan);}}
 // Ignore mutations created inside our own previews; never re-render every frame.
 new MutationObserver(records=>{if(records.some(r=>r.target instanceof Element&&(r.type==='attributes'?r.target.matches(scope):r.target.closest(scope)&&!r.target.closest('.settings-selected-preview,.settings-option-visual,.number-width-preview,.chart-sound-preview'))))schedule();}).observe(document.querySelector('qt-body')||document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden']});
 document.addEventListener('change',event=>{
  const select=event.target;
  if(!select.matches?.(`${scope.split(',').map(s=>s+' select').join(',')}`))return;
  updateSelect(select);
  if(['trLblPos','trLblVert'].includes(info(select)?.key)){
   select.closest(scope)?.querySelectorAll('select[data-input-key="trLblPos"],select[data-input-key="trLblVert"]').forEach(peer=>{if(peer!==select)updateSelect(peer);});
  }
 });
 function animateNumberChange(event){
  const input=event.target;
  if(!(input instanceof HTMLInputElement)||input.type!=='number'||!input.closest(scope))return;
  const previous=numberValues.get(input),next=input.value;
  numberValues.set(input,next);
  if(previous===undefined||previous===next||!next||!Number.isFinite(Number(next)))return;
  // Keep typing and its caret steady; animate stepping and committed values only.
  if(event.type==='input'&&event.inputType)return;
  const direction=Number(next)>=Number(previous)?1:-1;
  animatePreview(input,[{opacity:.35,transform:`translateY(${direction*4}px) scale(.96)`},{opacity:1,transform:'translateY(0) scale(1)'}],200);
 }
 document.addEventListener('input',animateNumberChange);
 document.addEventListener('change',animateNumberChange);
 let hot=null;
 document.addEventListener('pointerover',event=>{
  const next=event.target.closest?.(`${scope.split(',').flatMap(s=>[s+' .qt-number-step',s+' .settings-number-step']).join(',')}`);
  if(next===hot)return;hot?.classList.remove('pointer-hot');hot=next;hot?.classList.add('pointer-hot');
 },true);
 let hotRange=null;
 document.addEventListener('pointermove',event=>{
  const input=event.target instanceof HTMLInputElement&&event.target.type==='range'&&event.target.closest(scope)?event.target:null;
  let next=null;
  if(input){const r=input.getBoundingClientRect(),fraction=(Number(input.value)-(Number(input.min)||0))/((Number(input.max)||100)-(Number(input.min)||0));const thumb=r.left+9+(r.width-18)*fraction;if(Math.abs(event.clientX-thumb)<=13&&Math.abs(event.clientY-(r.top+r.height/2))<=13)next=input;}
  if(next===hotRange)return;hotRange?.classList.remove('range-thumb-hot');hotRange=next;hotRange?.classList.add('range-thumb-hot');
 },true);
 window.addEventListener('blur',()=>{hot?.classList.remove('pointer-hot');hot=null;hotRange?.classList.remove('range-thumb-hot');hotRange=null;});
 function refreshFonts(){document.querySelectorAll(scope).forEach(panel=>panel.querySelectorAll('select').forEach(select=>selectedValues.delete(select)));schedule();}
 document.fonts?.ready.then(refreshFonts);
 document.fonts?.addEventListener('loadingdone',refreshFonts);
 window.TerminalTextMotion={animate:nanoText};
 scan();
})();


(function installSettingsSelects(){
 if(typeof HTMLSelectElement==='undefined'||typeof HTMLDivElement==='undefined'||!HTMLDivElement.prototype.showPopover)return;
 const scope='#settings-modal,#qt-settings-modal,#drawing-settings,.indicator-settings-modal,#replay-toolbar';
 const menu=document.createElement('div');menu.id='settings-select-menu';menu.className='terminal-select-menu settings-select-menu';menu.setAttribute('popover','manual');menu.setAttribute('role','listbox');document.body.appendChild(menu);
 let owner=null,search='',searchTimer,dismissClick=false,menuFrame=0,exitAnimation=null;
 const opened=()=>menu.matches(':popover-open');
 document.addEventListener('terminal-settings-dismiss',()=>close());
 const ownerWatch=new MutationObserver(()=>{
  if(!owner)return;
  const panel=owner.closest(scope);
  const active=typeof TerminalSettingsPanels!=='undefined'?TerminalSettingsPanels.active?.owner:null;
  const activePanel=active?.modal||active?.root;
  if(panel?.id!=='replay-toolbar'&&activePanel&&activePanel!==panel){close();return;}
  if(!owner.isConnected||!panel||!panel.classList.contains('show')||panel.closest('[hidden],[inert]')||owner.getClientRects().length===0)close();
 });
 function close(focus=false,immediate=false){
  const select=owner;owner=null;cancelAnimationFrame(menuFrame);menuFrame=0;ownerWatch.disconnect();clearTimeout(searchTimer);
  select?.setAttribute('aria-expanded','false');
  const hide=()=>{if(opened())menu.hidePopover();menu.inert=false;};
  if(immediate||Boolean((document.querySelector('qt-body')||document.body)?.classList.contains('reduce-motion'))){exitAnimation?.cancel();exitAnimation=null;hide();}
  else if(opened()&&!exitAnimation){
   menu.inert=true;
   const animation=menu.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -4px'}],{duration:140,easing:'cubic-bezier(.23,1,.32,1)'});
   exitAnimation=animation;
   animation.finished.then(()=>{if(exitAnimation===animation){exitAnimation=null;hide();}},()=>{});
  }
  if(focus&&select?.isConnected)select.focus();
 }
 function options(){return [...menu.querySelectorAll('button[role="option"]:not(:disabled)')];}
 function open(select){
  if(typeof TerminalSettingsPanels!=='undefined')TerminalSettingsPanels.active?.owner?.closePopover?.();
  close(false,true);owner=select;search='';
  const valueFont=getComputedStyle(select);menu.style.setProperty('--settings-value-size',valueFont.fontSize);menu.style.setProperty('--settings-value-weight',valueFont.fontWeight);menu.style.fontFamily=valueFont.fontFamily;menu.style.letterSpacing=valueFont.letterSpacing;
  menu.replaceChildren();menu.setAttribute('aria-label',select.getAttribute('aria-label')||'Options');
  select.setAttribute('aria-controls',menu.id);select.setAttribute('aria-expanded','true');
  const positionGrid=select.dataset.inputKey==='cycPos';
  menu.dataset.positionGrid=String(positionGrid);
  const menuOptions=[...select.options].map((option,index)=>({option,index}));
  if(positionGrid){const order=['top_left','top_center','top_right','middle_left','middle_center','middle_right','bottom_left','bottom_center','bottom_right'];menuOptions.sort((a,b)=>order.indexOf(a.option.value)-order.indexOf(b.option.value));}
  menuOptions.forEach(({option,index})=>{
   if(option.hidden)return;
   const button=document.createElement('button');button.type='button';button.setAttribute('role','option');button.setAttribute('aria-selected',String(index===select.selectedIndex));
   button.disabled=option.disabled||option.parentElement?.disabled===true;
   button.setAttribute('aria-label',option.label.replaceAll('_',' '));
   const label=document.createElement('span'),check=document.createElement('span');
   const asset=select.classList.contains('settings-asset-select')?window.TerminalAssets?.info(option.value):null;
   if(asset){
    label.className='settings-asset-label';const image=document.createElement('img');image.src=asset.icon;image.alt='';
    const text=document.createElement('span');text.textContent=asset.symbol;label.append(image,text);button.title=option.value;
   }else if(!window.TerminalSettingVisuals?.optionLabel(select,option,label))label.textContent=option.label;
   check.textContent=index===select.selectedIndex?'✓':'';check.setAttribute('aria-hidden','true');button.append(label,check);
   button.addEventListener('click',()=>{
    const changed=select.selectedIndex!==index;close();
    if(changed){select.selectedIndex=index;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
    if(select.isConnected&&!(typeof window!=='undefined'&&window.QT_IOS_MOBILE))select.focus();
   });menu.appendChild(button);
  });
  menu.dataset.surface=select.closest('#replay-toolbar')?'replay':'settings';
  menu.showPopover();
  const rect=select.getBoundingClientRect();
  if(menu.dataset.surface==='replay'){
   let signature='';
   const position=()=>{
    if(owner!==select||!opened())return;
    const trigger=select.closest('.replay-scope-control,.replay-speed-control')||select;
    const anchor=trigger.getBoundingClientRect(),scale=anchor.width/(trigger.offsetWidth||anchor.width)||1;
    const dock=select.closest('#replay-toolbar').getBoundingClientRect();
    const next=[anchor.left,anchor.width,dock.top,dock.bottom,innerWidth,innerHeight].map(n=>Math.round(n*100)/100).join(':');
    if(next!==signature){
     signature=next;
     menu.style.setProperty('--replay-select-scale',String(scale));menu.style.setProperty('--replay-menu-min-width',(trigger.offsetWidth||anchor.width/scale)+'px');
     const above=dock.top-8,below=innerHeight-dock.bottom-8;
     menu.style.setProperty('--replay-menu-max-height',Math.max(32,(Math.max(above,below)-12)/scale)+'px');
     const size=menu.getBoundingClientRect();
     menu.style.left=Math.max(8,Math.min(anchor.left,innerWidth-size.width-8))+'px';
     menu.style.top=(above>=size.height+6?dock.top-size.height-6:below>=size.height+6?dock.bottom+6:Math.max(8,Math.min(dock.top-size.height-6,innerHeight-size.height-8)))+'px';
    }
    menuFrame=requestAnimationFrame(position);
   };
   position();
   const selected=menu.querySelector('[aria-selected="true"]:not(:disabled)')||options()[0];selected?.focus({preventScroll:true});if(selected)menu.scrollTop=Math.max(0,selected.offsetTop-menu.clientHeight/2);
   ownerWatch.observe(document.querySelector('qt-body')||document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','inert']});return;
  }
  // Measure single-line option text before fitting the menu inside the viewport.
  menu.style.width='max-content';menu.style.maxWidth=(innerWidth-16)+'px';
  const kind=menu.querySelector('.settings-option-visual')?.dataset.visualKind;
  menu.dataset.visualKind=kind||'text';
  const width=Math.min(innerWidth-16,Math.max(rect.width,Math.ceil(menu.getBoundingClientRect().width)));
  menu.style.width=width+'px';menu.style.maxHeight=Math.min(300,innerHeight-24)+'px';
  const height=menu.getBoundingClientRect().height,below=innerHeight-rect.bottom-8,above=rect.top-8;
  const upwards=below<Math.min(height,180)&&above>below;
  menu.style.maxHeight=Math.max(40,Math.min(300,upwards?above-6:below-6))+'px';
  menu.style.left=Math.max(8,Math.min(rect.left+(rect.width-width)/2,innerWidth-width-8))+'px';
  menu.style.top=(upwards?Math.max(8,rect.top-menu.getBoundingClientRect().height-5):rect.bottom+5)+'px';
  const selected=menu.querySelector('[aria-selected="true"]:not(:disabled)')||options()[0];selected?.focus({preventScroll:true});if(selected)menu.scrollTop=Math.max(0,selected.offsetTop-menu.clientHeight/2);
  ownerWatch.observe(document.querySelector('qt-body')||document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','inert']});
 }
 const isMobileSelectMode=()=>Boolean(typeof window!=='undefined'&&window.QT_IOS_MOBILE);
 const resolveSelect=target=>{
  if(!target||typeof target.closest!=='function')return null;
  if(isMobileSelectMode()){
   const visualWrap=target.closest('.settings-visual-control:not([data-visual-kind="text"])');
   if(!visualWrap)return null;
   const sel=visualWrap.querySelector?.('select');
   return (!sel||sel.disabled||sel.multiple||!sel.closest?.(scope))?null:sel;
  }
  const sel=target.closest('select');
  return (!sel||sel.disabled||sel.multiple||!sel.closest(scope))?null:sel;
 };
 document.addEventListener('pointerdown',event=>{
  dismissClick=false;
  if(opened()&&!exitAnimation&&!menu.contains(event.target)){
   close();dismissClick=true;event.preventDefault();event.stopImmediatePropagation();return;
  }
  const select=resolveSelect(event.target);
  if(event.button!==0||!select)return;
  if(isMobileSelectMode()){event.stopPropagation();return;}
  event.preventDefault();event.stopPropagation();select.focus({preventScroll:true});
 },true);
 document.addEventListener('click',event=>{
  if(dismissClick){dismissClick=false;event.preventDefault();event.stopImmediatePropagation();return;}
  if(opened()&&!exitAnimation&&!menu.contains(event.target)){
   close();event.preventDefault();event.stopImmediatePropagation();return;
  }
  const select=resolveSelect(event.target);
  if(!select)return;
  event.preventDefault();event.stopPropagation();if(owner===select&&opened()&&!exitAnimation)close();else open(select);
 },true);
 document.addEventListener('keydown',event=>{
  if(opened()&&!exitAnimation&&menu.contains(event.target)){
   if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();close(true);return;}
   if(event.key==='Tab'){event.stopImmediatePropagation();close(true);return;}
   if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopImmediatePropagation();document.activeElement?.closest('button[role="option"]')?.click();return;}
   const items=options(),index=items.indexOf(document.activeElement);
   if(['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
    event.preventDefault();event.stopImmediatePropagation();
    const step=menu.dataset.positionGrid==='true'&&['ArrowDown','ArrowUp'].includes(event.key)?3:1;
    const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(['ArrowDown','ArrowRight'].includes(event.key)?step:-step)+items.length)%items.length;items[next]?.focus();return;
   }
   if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.key!==' '){
    event.preventDefault();event.stopImmediatePropagation();clearTimeout(searchTimer);search+=event.key.toLowerCase();searchTimer=setTimeout(()=>search='',600);items.find(item=>item.textContent.trim().toLowerCase().startsWith(search))?.focus();
   }
   return;
  }
  const select=resolveSelect(event.target);
  if(select&&['Enter',' ','ArrowDown','ArrowUp'].includes(event.key)){
   event.preventDefault();event.stopImmediatePropagation();open(select);
  }
 },true);
 menu.addEventListener('toggle',event=>{if(event.newState==='closed'&&!opened())close();});
 window.addEventListener('resize',()=>close());
 document.addEventListener('wheel',event=>{if(opened()&&!menu.contains(event.target))close();},{capture:true,passive:true});
})();


window.VolumeProfile = VolumeProfile; window.DrawingModel = DrawingModel; window.ColorPicker = ColorPicker; window.TemplateMenu = TemplateMenu; window.DrawingSettings = DrawingSettings; window.DrawingEditor = DrawingEditor; window.DrawingManager = DrawingManager; window.TerminalSettingsPanels = TerminalSettingsPanels; window.TerminalLanguage = TerminalLanguage; window.ui = ui;