import React, { useRef, useState } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native';
import { WebView } from 'react-native-webview';
import { mapTemplate } from '../components/mapTemplate';
import Topbar from '../components/Topbar';

const MapScreen = () => {
  const [targetCoords, setTargetCoords] = useState(null);
  const webViewRef = useRef(null);

  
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
      console.error("Virhe viestin käsittelyssä:", err);
    }
  };

  const handleConfirmTarget = () => {
    if (!targetCoords) {
      Alert.alert("Huomio", "Valitse ensin pudotuskohde napauttamalla karttaa.");
      return;
    }

    Alert.alert(
      "Kohde valittu",
      `Lähetetäänkö kopteri kohteeseen?\nLat: ${targetCoords.lat.toFixed(5)}\nLng: ${targetCoords.lng.toFixed(5)}`,
      [
        { text: "Peruuta", style: "cancel" },
        { text: "Lähetä kopteri", onPress: () => alert("Reitti asetettu kopterille!") },
      ]
    );
  };

  const handleSearch = (query) => {
    webViewRef.current?.postMessage(JSON.stringify({
      type: 'SEARCH_LOCATION',
      query,
    }));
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

      <Topbar targetCoords={targetCoords} onSearch={handleSearch} />

      {/* Alapalkki aluun kovakoodttuna, tulee siirtää BottomBar-komponentiksi */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.btn, !targetCoords && styles.btnDisabled]}
          onPress={handleConfirmTarget}
        >
          <Text style={styles.btnText}>
            {targetCoords ? "VAHVISTA PUDOTUSPISTE" : "VALITSE PISTE KARTALTA"}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  map: {
    flex: 1,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 30,
    left: 20,
    right: 20,
  },
  btn: {
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    elevation: 4,
  },
  btnDisabled: {
    backgroundColor: '#475569',
  },
  btnText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 15,
  },
});

export default MapScreen;