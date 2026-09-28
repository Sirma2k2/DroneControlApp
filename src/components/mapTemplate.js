export const mapTemplate = `
<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=yes" />
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { height: 100%; width: 100%; overflow: hidden; background: #e5e7eb; }
      #map { height: 100vh; width: 100vw; }
      .leaflet-control-attribution { display: none; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      var map = L.map('map', { zoomControl: false }).setView([65.0121, 25.4651], 13);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      setTimeout(function() { map.invalidateSize(); }, 200);

      var targetMarker = null;
      var targetCircle = null;
      var searchMarker = null;

      function searchLocation(query) {
        fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=' + encodeURIComponent(query), {
          headers: { 'Accept-Language': 'fi' }
        })
          .then(function(response) { return response.json(); })
          .then(function(results) {
            if (!results.length) {
              return;
            }

            var result = results[0];
            var location = [Number(result.lat), Number(result.lon)];
            map.setView(location, 15);

            if (searchMarker) {
              searchMarker.setLatLng(location);
            } else {
              searchMarker = L.marker(location).addTo(map);
            }

            searchMarker.bindPopup(result.display_name).openPopup();
          })
          .catch(function(error) {
            console.error('Paikkahaku epäonnistui:', error);
          });
      }

      function handleNativeMessage(event) {
        try {
          var message = JSON.parse(event.data);
          if (message.type === 'SEARCH_LOCATION' && message.query) {
            searchLocation(message.query);
          } else if (message.type === 'CLEAR_SEARCH') {
            if (searchMarker) {
              map.removeLayer(searchMarker);
              searchMarker = null;
            }
          }
        } catch (error) {
          console.error('Viestin käsittely epäonnistui:', error);
        }
      }

      document.addEventListener('message', handleNativeMessage);
      window.addEventListener('message', handleNativeMessage);

      // Kuunnellaan kartan painalluksia
      map.on('click', function(e) {
        var lat = e.latlng.lat;
        var lng = e.latlng.lng;

        // Jos pudotuspiste on jo olemassa, siirretään sitä. Muuten luodaan uusi.
        if (!targetMarker) {
          targetMarker = L.marker([lat, lng]).addTo(map);
          targetMarker.bindPopup("<b>Syötin pudotuspaikka</b>").openPopup();

          targetCircle = L.circle([lat, lng], {
            color: '#0284c7',
            fillColor: '#38bdf8',
            fillOpacity: 0.25,
            radius: 50 // 50 metrin pudotusalue
          }).addTo(map);
        } else {
          targetMarker.setLatLng([lat, lng]);
          targetCircle.setLatLng([lat, lng]);
          targetMarker.openPopup();
        }

        // Lähetetään klikatut koordinaatit React Nativeen
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            type: 'TARGET_SELECTED',
            lat: lat,
            lng: lng
          }));
        }
      });
    </script>
  </body>
</html>
`;