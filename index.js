const express = require('express')
const cookieParser = require('cookie-parser')
require('dotenv').config()

const path = require('path')

const app = express()

const dbConnection = require('./src/config/dbCon')

dbConnection()

app.use(cookieParser())


const port = process.env.PORT || 3000;



app.use(express.json())

const userRoutes = require('./src/routes/user.route')

const productRoutes = require('./src/routes/product.route')

const orderRoutes = require('./src/routes/order.route')

const analyticsRoutes = require('./src/routes/analytics.routes')

app.use('/api', userRoutes);
app.use('/api', productRoutes);
app.use('/api', orderRoutes);
app.use('/api', analyticsRoutes);


app.listen(port, () => {
  console.log(`Your server is running on http://localhost:${port}/`);

})

