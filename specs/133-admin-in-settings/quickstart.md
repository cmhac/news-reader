# Check it

1. `pnpm dev:web`, open `http://localhost:5173/settings` (the sample app signs in an administrator): the Admin button is at the top right and the navigation has four places.
2. Choose Admin, then the back arrow: Settings returns.
3. Open `/settings?demo=reader`: no button.
4. `pnpm test` and `pnpm --filter @news-reader/client exec playwright test admin saved-newsletters`.
