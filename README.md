# StrideLab — GitHub Pages

Static, read-only dashboard. The dashboard reads `data.json`; it does not write data back to GitHub.

## Update workout data

1. Open `data.json` in your GitHub repository.
2. Choose **Edit this file**.
3. Add/edit/remove an object inside `activities`.
4. Commit the change. GitHub Pages will publish the updated JSON.

## Activity fields

- `id`: unique string, e.g. `run-2026-001`
- `date`: `YYYY-MM-DD`
- `type`: one of the values in `types`
- `completed`: `true` or `false`
- `details`: description / workout subtype
- `durationSec`: duration in seconds
- `calories`: number
- `mileage`: distance in km (use `0` if not applicable)
- `paceSec`: seconds per km (use `0` if not applicable)
- `elevation`: elevation gain in metres
- `shoe`: exact shoe name from `shoes`, or empty string

## Shoe fields

Each item in `shoes` has `name`, `base` (previous/initial mileage in km), and `lifespan` (maximum mileage in km). Yearly mileage is calculated from completed Run/Walk activities assigned to that shoe.

## Example

```json
{
  "id": "run-2026-001",
  "date": "2026-01-03",
  "type": "Run",
  "completed": true,
  "details": "Easy run",
  "durationSec": 3600,
  "calories": 420,
  "mileage": 8.2,
  "paceSec": 439,
  "elevation": 35,
  "shoe": "ASICS Novablast 5"
}
```

**Important:** JSON is strict. Use double quotes, commas between properties/items, and no trailing comma.
