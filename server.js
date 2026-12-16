const express = require('express');
const { createRequestHandler } = require('@expo/server/adapter/express');
const path = require('path');

const app = express();

app.use(express.static(path.join(__dirname, 'dist/client'), { maxAge: '1h' }));
app.all('*', createRequestHandler({ build: path.join(__dirname, 'dist/server') }));

const port = process.env.PORT || 3000;
app.listen(port, '0.0.0.0', () => {
  console.log(`Servidor corriendo en puerto ${port}`);
});