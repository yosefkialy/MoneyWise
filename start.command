#!/bin/zsh
# Launch MoneyWise with a double-click
cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  echo "Installing dependencies (first run)..."
  npm install
fi

if [ ! -d client/dist ]; then
  echo "Building the UI..."
  npm run build
fi

echo "Opening MoneyWise at http://localhost:5917 ..."
(sleep 1.5 && open http://localhost:5917) &
exec npm start
