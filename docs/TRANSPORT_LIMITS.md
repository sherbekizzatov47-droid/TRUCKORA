# Transport configuration

The shared capacity table in `frontend/src/features/matching/equipment.js` sets the upper envelope for each marketplace category. The server and browser use the same values. Operators can edit them for their supported fleet and rebuild. The recorded vehicle capacity and volume must come from the operator’s own vehicle specifications. The lower of the recorded capacity and the category envelope governs matching.

The default ranges use common European freight body sizes as references. Schmitz Cargobull lists curtainsider body lengths up to 16.37 m and refrigerated variants up to 16.8 m. Mercedes-Benz lists Sprinter panel vans with payloads up to about 2.5 tonnes. Category caps are rounded operational limits. Load ratings, registration, axle loads and route legality require separate verification.

- https://www.cargobull.com/en/use/beverages/s-cs-universal
- https://www.cargobull.com/use/pharma/s-ko-cool
- https://www.mercedes-benz.co.uk/vans/models/sprinter/panel-van/overview.html

Equipment measurements are optional for V6 clients. When cargo specifies the largest upright piece, matching requires the vehicle’s measured internal dimensions. Horizontal rotation is allowed. Missing legacy measurements are never guessed. Historical vehicles and trips that exceed the configured envelope remain visible to their driver for explicit correction.
