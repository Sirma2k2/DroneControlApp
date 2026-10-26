import React, { useRef, useState, useEffect } from 'react';
import { StyleSheet, View, Alert } from 'react-native';
import { WebView } from 'react-native-webview';
import { mapTemplate } from '../components/mapTemplate';
import Topbar from '../components/Topbar';
import BottomBar from '../components/BottomBar';
import { colors } from '../components/Theme';

// Tuodaan yhteyskerros
import { DroneLink, runBaitDrop } from '../link/DroneLink';
import { connectBluetooth } from '../link/bluetoothTransport';

const MapScreen = () => {
  const [targetCoords, setTargetCoords] = useState(null);
  const [droneLink, setDroneLink] = useState(null);
  const [telemetry, setTelemetry] = useState(null);
  const [isConnecting, setIsConnecting] = useState(false);

  const webViewRef = useRef(null);

  // Suljetaan yhteys kun ruutu poistuu
  useEffect(() => {
    return () => {
      if (droneLink) {
        droneLink.stop();
      }
    };
  }, [droneLink]);

  // Yhdistetään käyttäjän valitsemaan laitteeseen BottomBarista
  const handleConnectDevice = async (macAddress) => {
    setIsConnecting(true);
    try {
      const transport = await connectBluetooth(macAddress);
      const link = new DroneLink(transport);

      // Kuunnellaan telemetriaa (akku, GPS, koordinaatit)
      link.on('telemetry', (t) => {
        setTelemetry({ ...t });

        // Päivitetään kopterin sijainti Leaflet-kartalle
        if (t.position?.lat && t.position?.lon) {
          webViewRef.current?.postMessage(JSON.stringify({
            type: 'DRONE_LOCATION',
            lat: t.position.lat,
            lng: t.position.lon,
            heading: t.position.heading || 0,
          }));
        }
      });


      link.on('statustext', ({ text }) => {
        console.log("[FC STATUSTEXT]:", text);
      });

      link.start();
      setDroneLink(link);
      Alert.alert("Yhdistetty", "Bluetooth-yhteys lennonohjaimeen avattu onnistuneesti!");
    } catch (err) {
      console.error("Yhteysvirhe:", err);
      Alert.alert("Yhteysvirhe", "Yhdistäminen epäonnistui: " + (err.message || err));
    } finally {
      setIsConnecting(false);
    }
  };

  // Katkaistaan yhteys
  const handleDisconnectDevice = () => {
    if (droneLink) {
      droneLink.stop();
      setDroneLink(null);
      setTelemetry(null);
      Alert.alert("Yhteys katkaistu", "Yhteys droniin suljettu.");
    }
  };

  // Karttaviestit (kohteen valinta klikkaamalla)
  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.type === 'TARGET_SELECTED') {
        setTargetCoords({
          lat: data.lat,
          lng: data.lng,
        });
      }
    } catch (err) {
      console.error("Virhe karttaviestissä:", err);
    }
  };

  // Syötinpudotuksen suoritus
  const handleConfirmTarget = async () => {
    if (!targetCoords) {
      Alert.alert("Huomio", "Valitse ensin pudotuskohde kartalta.");
      return;
    }

    if (!droneLink) {
      Alert.alert("Ei yhteyttä", "Yhdistä drooniin ennen lennon aloittamista.");
      return;
    }

  
    try {
      await runBaitDrop(
        droneLink,
        {
          takeoffAlt: 3, //säädetään matalaksi syötinpudotusta varten, voi muuttaa vielä
          speed: 4,
          drop: { lat: targetCoords.lat, lon: targetCoords.lng },
        },
        {
          confirm: async ({ distanceM, warnings }) => {
            return new Promise((resolve) => {
              const warningText = warnings.length > 0 ? `\n\nVaroitukset:\n- ${warnings.join('\n- ')}` : '';
              Alert.alert(
                "Vahvista syötinpudotus",
                `Etäisyys kohteeseen: ${Math.round(distanceM)} m${warningText}\n\nKäynnistetäänkö nousu ja pudotus?`,
                [
                  { text: "Peruuta", style: "cancel", onPress: () => resolve(false) },
                  { text: "Lennä ja pudota", style: "destructive", onPress: () => resolve(true) },
                ]
              );
            });
          },
          log: (msg) => console.log("[BAIT DROP]:", msg),
        }
      );
    } catch (error) {
      console.error("Lentovirhe:", error);
      Alert.alert("Lennätys keskeytyi", error.message || "Virhe droonia komentaessa.");
    }
  };

  // Hätä-RTL (kotiinpaluu)
  const handleReturnHome = async () => {
    if (!droneLink) return;
    try {
      await droneLink.returnToLaunch();
      Alert.alert("RTL Aktivoitu");
    } catch (err) {
      Alert.alert("RTL Epäonnistui", err.message);
    }
  };

  const handleSearch = (query) => {
    webViewRef.current?.postMessage(JSON.stringify({ type: 'SEARCH_LOCATION', query }));
  };

  const handleClearSearch = () => {
    webViewRef.current?.postMessage(JSON.stringify({ type: 'CLEAR_SEARCH' }));
  };

  return (
    <View style={styles.container}>
      <WebView
        ref={webViewRef}
        originWhitelist={['*']}
        source={{ html: mapTemplate }}
        style={styles.map}
        javaScriptEnabled={true}
        domStorageEnabled={true}
        onMessage={handleMessage}
      />

      <Topbar
        targetCoords={targetCoords}
        onSearch={handleSearch}
        onClear={handleClearSearch}
      />

      <BottomBar
        targetCoords={targetCoords}
        onConfirm={handleConfirmTarget}
        onReturnHome={handleReturnHome}
        droneLink={droneLink}
        telemetry={telemetry}
        isConnecting={isConnecting}
        onConnectDevice={handleConnectDevice}
        onDisconnectDevice={handleDisconnectDevice}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  map: {
    flex: 1,
  },
});

export default MapScreen;