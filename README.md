# Mobiilisovelluksella ohjattava kalastusmultikopteri

Opinnäytetyö (Oulun ammattikorkeakoulu, 2026) – Tieto- ja viestintätekniikka.

Tämän projektin tavoitteena oli suunnitella ja toteuttaa mobiilisovellus, jolla voidaan ohjata ja valvoa kalastusmultikopteria langattomasti älypuhelimella.

> **Huom:** Opinnäytetyö toteutettiin parityönä. Tämä repositorio keskittyy ensisijaisesti mobiilisovelluksen, käyttöliittymän ja tiedonsiirtokerroksen toteutukseen.

## 🔗 Linkit
* **Opinnäytetyöraportti (Theseus): https://urn.fi/URN:NBN:fi:amk-2026121745417 

---

## 📱 Keskeiset ominaisuudet & Oma roolini

Vastasin projektissa mobiilisovelluksen kehityksestä, tiedonsiirron integroinnista sekä kokonaisuuden testauksesta:

* **Käyttöliittymä (UI/UX):** Suunnittelin ja toteutin mobiilisovelluksen ohjausnäkymät ja käyttökokemuksen (React Native / Expo).
* **Tiedonsiirto ja rajapinnat:** Toteutin langattoman yhteyden mobiililaitteen ja ohjausjärjestelmän välille hyödyntäen **Bluetooth Classic (SPP/RFCOMM)** -yhteyttä ja **MAVLink 2** -protokollaa.
* **Testaus ja vianmääritys:** Suoritin toiminnallista testausta, yhteyden vakauden seurantaa ja ongelmanratkaisua sovelluksen sekä ulkoisen rajapinnan välillä.
* **Dokumentointi ja versionhallinta:** Vastasin oman osuuteni teknisestä dokumentoinnista sekä koodin hallinnasta Gitillä.

## 🛠️ Teknologiat

* **Mobiilikehitys:** React Native, Expo, JavaScript
* **Tiedonsiirto & Protokollat:** Bluetooth Classic (SPP / RFCOMM), MAVLink 2
* **Ohjausjärjestelmä (rajapinta):** ArduPilot
* **Työkalut:** Git, GitHub

## 🏗️ Arkkitehtuuri (ylätaso)

[ Älypuhelin / Mobiilisovellus ]
             │
             ▼  (Bluetooth Classic: SPP / RFCOMM + MAVLink 2)
[ Ohjausjärjestelmä / ArduPilot ]

## 📸 Kuvakaappaukset

Karttaäkymä:
<img width="1240" height="2772" alt="image" src="https://github.com/user-attachments/assets/6b36db34-a331-4020-992d-3fb8431be74d" />


Ohjausnäkymä/Yhteysnäkymä: 
<img width="1240" height="2772" alt="image" src="https://github.com/user-attachments/assets/ee9c1704-2d5c-418b-ba2d-c98aa9fc35c7" />


## 🚀 Asennus ja paikallinen ajo

# 1. Kloonaa repositorio
git clone https://github.com/kayttajanimi/repon-nimi.git

# 2. Siirry projektikansioon
cd repon-nimi

# 3. Asenna riippuvuudet
npm install

# 4. Käynnistä sovellus
npx expo start


> *Huomio:* Osa Bluetooth- ja sarjaliikenneominaisuuksista vaatii fyysisen Android-laitteen ja kehityskoosteen (Development Build), eikä toimi suoraan tavallisessa Expo Go -sovelluksessa tai emulaattorissa.
