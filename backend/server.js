const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');
require('dotenv').config();

const app = express();

// CORS configuration for production
const corsOptions = {
  origin: process.env.NODE_ENV === 'production' 
    ? ['https://complete-ecommerce.onrender.com', 'https://yourdomain.com']
    : 'http://localhost:3000',
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, '../frontend/build')));
}

// Cache for products
let cachedProducts = null;
let lastCacheTime = 0;
const CACHE_DURATION = 5 * 60 * 1000;

const DUMMY_JSON_API = 'https://dummyjson.com';

// API Routes
app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'E-commerce API is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    usingApi: 'DummyJSON (https://dummyjson.com)'
  });
});

app.get('/api/products', async (req, res) => {
  try {
    const { category, limit = 20, skip = 0, search, sort = 'newest' } = req.query;
    
    // Check cache
    const now = Date.now();
    if (!cachedProducts || (now - lastCacheTime) > CACHE_DURATION) {
      const response = await axios.get(`${DUMMY_JSON_API}/products?limit=100`);
      cachedProducts = response.data.products;
      lastCacheTime = now;
      console.log('📦 Products cached');
    }
    
    let products = [...cachedProducts];
    
    // Apply filters
    if (category && category !== 'all') {
      products = products.filter(p => 
        p.category.toLowerCase() === category.toLowerCase()
      );
    }
    
    if (search) {
      const searchLower = search.toLowerCase();
      products = products.filter(p => 
        p.title.toLowerCase().includes(searchLower) ||
        p.description.toLowerCase().includes(searchLower) ||
        p.category.toLowerCase().includes(searchLower) ||
        p.brand.toLowerCase().includes(searchLower)
      );
    }
    
    // Sorting
    if (sort === 'price-low-high') {
      products.sort((a, b) => a.price - b.price);
    } else if (sort === 'price-high-low') {
      products.sort((a, b) => b.price - a.price);
    } else if (sort === 'rating') {
      products.sort((a, b) => b.rating - a.rating);
    } else if (sort === 'newest') {
      products.sort((a, b) => b.id - a.id);
    }
    
    // Pagination
    const total = products.length;
    const start = parseInt(skip);
    const end = start + parseInt(limit);
    const paginatedProducts = products.slice(start, end);
    
    res.json({
      products: paginatedProducts,
      total,
      skip: start,
      limit: parseInt(limit),
      hasMore: end < total
    });
  } catch (error) {
    console.error('Error fetching products:', error.message);
    res.status(500).json({ error: 'Failed to fetch products' });
  }
});

app.get('/api/products/:id', async (req, res) => {
  try {
    const response = await axios.get(`${DUMMY_JSON_API}/products/${req.params.id}`);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching product:', error.message);
    res.status(404).json({ error: 'Product not found' });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    const response = await axios.get(`${DUMMY_JSON_API}/products/categories`);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching categories:', error.message);
    // Default categories
    res.json([
      'smartphones', 'laptops', 'fragrances', 'skincare', 'groceries',
      'home-decoration', 'furniture', 'tops', 'womens-dresses',
      'womens-shoes', 'mens-shirts', 'mens-shoes', 'mens-watches',
      'womens-watches', 'womens-bags', 'womens-jewellery', 'sunglasses',
      'automotive', 'motorcycle', 'lighting'
    ]);
  }
});

app.get('/api/products/search/:query', async (req, res) => {
  try {
    const response = await axios.get(`${DUMMY_JSON_API}/products/search?q=${req.params.query}`);
    res.json(response.data);
  } catch (error) {
    console.error('Error searching products:', error.message);
    res.status(500).json({ error: 'Failed to search products' });
  }
});

app.get('/api/products/category/:category', async (req, res) => {
  try {
    const response = await axios.get(`${DUMMY_JSON_API}/products/category/${req.params.category}`);
    res.json(response.data);
  } catch (error) {
    console.error('Error fetching category products:', error.message);
    res.status(500).json({ error: 'Failed to fetch category products' });
  }
});

// Mock authentication
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  
  const mockUser = {
    id: 1,
    name: 'Demo User',
    email: email || 'demo@example.com',
    avatar: 'https://i.pravatar.cc/150?img=1',
    phone: '+1 (555) 123-4567',
    address: '123 Main St, New York, NY 10001',
    joined: '2023-01-15'
  };
  
  res.json({
    success: true,
    user: mockUser,
    token: 'mock-jwt-token-' + Date.now()
  });
});

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  
  const mockUser = {
    id: Date.now(),
    name: name || 'New User',
    email: email,
    avatar: 'https://i.pravatar.cc/150?img=' + Math.floor(Math.random() * 70),
    phone: '',
    address: '',
    joined: new Date().toISOString().split('T')[0]
  };
  
  res.json({
    success: true,
    user: mockUser,
    token: 'mock-jwt-token-' + Date.now()
  });
});

// Mock orders (in-memory storage)
const orders = [];

app.post('/api/orders', (req, res) => {
  try {
    const order = {
      id: orders.length + 1,
      ...req.body,
      status: 'Processing',
      orderNumber: `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      createdAt: new Date().toISOString(),
      estimatedDelivery: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      items: req.body.items || [],
      total: req.body.total || 0,
      shippingAddress: req.body.shippingAddress || {},
      paymentMethod: req.body.paymentMethod || 'Credit Card'
    };
    
    orders.push(order);
    res.json({ success: true, order });
  } catch (error) {
    console.error('Error creating order:', error.message);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

app.get('/api/orders/user/:userId', (req, res) => {
  const userOrders = orders.filter(order => order.userId === parseInt(req.params.userId));
  res.json(userOrders);
});

// Serve React app in production
if (process.env.NODE_ENV === 'production') {
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/build', 'index.html'));
  });
}
const PORT = process.env.PORT || 5000;

// ⚡ ADD THIS BEFORE app.listen():
if (process.env.NODE_ENV === 'production') {
  const path = require('path');
  app.use(express.static(path.join(__dirname, '../frontend/build')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/build', 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`✅ Server running on port ${PORT}`);
});