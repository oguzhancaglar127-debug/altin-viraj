# Altın Viraj

Kapadokya'da geçen, tarayıcıda çalışan, tek HTML dosyalık 3D yarış oyunu. Kodu Claude Opus 5.6 yazdı, [Pixagor AI](https://www.youtube.com/@pixagorai) kanalında denendi.

11 rakip, hasar, pit stop, yarış ortasında başlayan yağmur, tekrar izleme, serbest sürüş ve arkadaşlarla online yarış. Oyun motoru, hazır 3D model, doku ya da ses dosyası yok: çizim için Three.js, online yarışta bağlantı için PeerJS kullanılıyor, kalanı koddan çıkıyor. Peribacaları, Erciyes, kaya kalesi ve 127 sıcak hava balonu da kodla çiziliyor. Pist, araba, takım, pilot ve sponsor adları uydurmadır.

## Oyna

**[oguzhancaglar.io/altin-viraj](https://oguzhancaglar.io/altin-viraj/)** (bilgisayardan)

İstersen `index.html` dosyasını indirip tarayıcıda aç. Kurulum gerekmez.

| Tuş | İş |
|---|---|
| Ok tuşları / WASD | Sür |
| Boşluk | El freni, drift |
| Shift | Batarya |
| E | Pite gir, lastik seç |
| C | Kamera |
| R | Piste dön |
| P | Duraklat |
| M | Ses |

## Pit ve yağmur

Menüde Hava için "Değişken"i seçersen yağmur yarışın ortasında başlar. Yol yavaş yavaş ıslanır, kuru lastik kaymaya başlar. E tuşu pit çağırır: önce önerilen lastiği, bir daha basınca ötekini seçer, üçüncüde iptal eder. Araç pit yolunda kendi gider, yeşil yanınca gaza basarsın. Rakipler de kendi kararını verir, kimi erken girer, kimi bir tur daha bekler. Pit yaklaşık 16 saniye kaybettirir. Hasar "Gerçekçi" iken kırılan kanat da yalnız pitte değişir.

Bilgisayar oyunudur, oyun koluyla da oynanır (pit için Y ya da üçgen). Telefondan açanı `mobil.html` karşılar.

## Arabalar

| Araba | Takım | Pilot | Takım arkadaşı |
|---|---|---|---|
| Duygu (pembe) | Gönül Racing | Mira Günışık | Neşe, Ela Çağlayan |
| Ateş (kırmızı) | Kızılçukur Racing | Aras Kıvanç | Alev, Rüya Demirsoy |
| Poyraz (turkuaz) | Erciyes Motor | Kaan Yücedağ | Bora, Luka Marenzi |
| Gece (siyah, fıstık yeşili) | Obsidyen Works | Nova Karan | Yıldız, Kaito Arashima |
| Deniz (beyaz, mavi) | Irmak Aero | Derin Alaca | Nehir, Lasse Fjordal |
| Güneş (sarı) | Günebakan GP | Umut Sarıbey | Şafak, Mateo Solarez |

## Arkadaşlarla yarış

Menüden "Arkadaşlarla"yı seç, adını yaz, oda kur. Davet kodunu ya da linkini gönder. En çok 6 kişi girebilir, bot sayısını odayı kuran seçer, bot olmadan 1'e 1 de yarışılır. İsimler arabaların üstünde yazar.

Oyunun kendi sunucusu yok. Oyuncular birbirini [PeerJS](https://peerjs.com)'in ücretsiz sunucusu üzerinden bulur, sonra doğrudan bağlanır. Bu yüzden aynı odadakilerin tarayıcıları birbirinin IP adresini görür. Telefon interneti ile okul ve iş yeri ağları bu bağlantıyı engelleyebilir.

## Nasıl yapıldı?

İlk prompt:

> Tarayıcıda çalışan, tek HTML dosyalık 3D bir formula yarış oyunu yap. Gerçek takım, pilot ve marka adı kullanma, hepsini kendin uydur. Sürüş hissi iyi olsun: hız, fren, drift, viraj kenarları. 3 tur, 5 rakip, tur süresi, mini harita, motor sesi. Grafikler gözüme oyun gibi görünsün, prototip gibi değil.

İkinci prompt: "oyunun grafiklerini geliştir".

## Kaynak kod

| Dosya | İçerik |
|---|---|
| `kaynak/main.js` | Oyun döngüsü, kamera, arayüz |
| `kaynak/fizik.js` | Lastik, süspansiyon, yere basma |
| `kaynak/carpisma.js` | Çarpışma ve hasar |
| `kaynak/pilot.js` | Yapay pilotlar ve sürüş yardımı |
| `kaynak/yaris.js` | Yarış simülasyonu |
| `kaynak/hava.js` | Yağmurun saati, yolun ıslanması, lastik tutuşu |
| `kaynak/pit.js` | Pit yolu, lastik değişimi, rakiplerin pit kararı |
| `kaynak/ekip.js` | Pit ekibi |
| `kaynak/ag.js` | Davet kodlu oda, oyuncular arası bağlantı |
| `kaynak/uzak.js` | Öteki oyuncuların araçları |
| `kaynak/track.js` | Pist |
| `kaynak/world.js` | Çevre, ışık, tribünler |
| `kaynak/kapadokya.js` | Peribacaları, balonlar, kale, kaya tüneli, taş evler |
| `kaynak/car.js` | Araçlar ve takımlar |
| `kaynak/boru.js` | Görüntü efektleri |
| `kaynak/fx.js` | Kıvılcım, duman, lastik izi |
| `kaynak/enkaz.js` | Kopan parçalar |
| `kaynak/yagmur.js` | Yağmur damlaları |
| `kaynak/tekrar.js` | Yarış tekrarı |
| `kaynak/audio.js` | Motor ve ortam sesi |
| `kaynak/sayfa.html` | Menü ve yarış ekranı |
| `kaynak/yazi/` | Yazı tipleri |
| `kaynak/mobil.html` | Telefondan girenlere gösterilen sayfa |

Derlemek için: `npm install && npm run derle`

## Lisans

MIT. [Three.js](https://threejs.org) ve [PeerJS](https://peerjs.com) de MIT lisanslıdır. Yazı tipleri [Big Shoulders](https://github.com/xotypeco/big_shoulders) ve [Instrument Sans](https://github.com/Instrument/instrument-sans), SIL Open Font License 1.1 ile dağıtılır; lisans metinleri `kaynak/yazi/` içindedir.
