export const mapTemplate = `
<!DOCTYPE html>
<html>
  <head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=yes" />
    <!-- Leaflet CSS ilman blokkaavia integrity-tarkistuksia -->
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { height: 100%; width: 100%; overflow: hidden; background: #e5e7eb; }
      #map { height: 100vh; width: 100vw; }
    </style>
  </head>
  <body>
    <div id="map"></div>
    <script>
      var map = L.map('map', {
        zoomControl: false
      }).setView([65.0121, 25.4651], 13);

      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(map);

      var marker = L.marker([65.0121, 25.4651]).addTo(map);
      marker.bindPopup("<b>Drooni</b>").openPopup();

      var circle = L.circle([65.0121, 25.4651], {
        color: 'red',
        fillColor: '#f03',
        fillOpacity: 0.2,
        radius: 300
      }).addTo(map);

      
      setTimeout(function() {
        map.invalidateSize();
      }, 200);
    </script>
  </body>
</html>
`;