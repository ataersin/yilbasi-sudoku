# Yılbaşı Sudoku Yarışı
İki kişilik online sudoku yarışı. Derleme yok, statik dosyalar: GitHub Pages'te doğrudan çalışır.

- `sudoku.js` bulmaca üretici ve zorluk ölçer
- `net.js` iki cihazı buluşturan MQTT katmanı (herkese açık aktarıcılar)
- `app.js` oyun kuralları, ekranlar, istatistik
- Reverse ve dondurma süreleri: `app.js` başındaki `REV`, `ICE`, `HOT`
