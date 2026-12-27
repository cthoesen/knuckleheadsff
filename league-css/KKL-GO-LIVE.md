# Putting the new look on the real KKL

League: https://www47.myfantasyleague.com/2026/home/45267

You change the same two things you changed on the test league: the header message and the custom CSS address. Nothing else on the site needs editing.

## When

Pick a time with no games on, because the site looks half finished for the minute between the two changes. The safest time is after the Week 17 games. If you want it sooner, do it on a Tuesday or Wednesday.

## Step 1: save what's there now

1. Log in to the real KKL and open the settings for **Home Page Message #1 (Header)**.
2. Select everything in the box, copy it, and paste it into a new text file. Name it `KKL old header` and keep it.
3. Your current custom CSS address is below. You need it only if you switch back.

```text
https://knuckleheadsff.com/css/dark-kkl.min.css?v=20260825
```

## Step 2: change the header

1. Open `league-css/kkl-header-draft.txt`, select everything, and copy it. Use this copy, not the one from the test league. It was updated on December 27 to keep KKL's own browser tab icon.
2. In Home Page Message #1, delete everything, paste the new header, and save.

## Step 3: change the custom CSS address

Replace the old address with this one, and save:

```text
https://knuckleheadsff.com/css/gp-kkl.min.css?v=20261228
```

## Step 4: check it

Reload the page, then look at these on a computer and on your phone:

- Home page: new banner, 17 icons, and the Bourbon, Scotch and Beer bars
- Live scoring: the leading team has a small up arrow by its score
- Set Lineup, Add/Drop and Trades, while logged in
- The skin picker (paintbrush, top left): KKL Green first, then the 32 NFL teams
- The menu on your phone

## What owners will notice

- Owners using an NFL team skin keep it.
- Everyone else gets KKL Green, because the old plain color themes are gone.
- If something looks odd, they should reload the page once.

## To switch back

Paste your saved `KKL old header` into Home Page Message #1, put the old CSS address back, and save both. The old files are still on the site, so the old look comes straight back.
