import {
  BadgeIndianRupee,
  ChefHat,
  CirclePlus,
  CreditCard,
  Edit3,
  Home,
  LogIn,
  LogOut,
  Minus,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  TicketPercent,
  Trash2,
  UserRound,
  Utensils
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, clearSession, getStoredUser, setSession } from "./api.js";

const emptyFood = { name: "", description: "", price: "", category: "", image: "", imagePublicId: "" };
const emptyAddress = { line1: "", city: "", state: "", pincode: "" };
const seedFoods = [
  {
    _id: "demo-1",
    name: "Margherita Pizza",
    description: "Stone-baked pizza with fresh mozzarella, basil and tomato sauce.",
    price: 299,
    category: "Pizza",
    image: "https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?auto=format&fit=crop&w=900&q=80",
    averageRating: 4.8,
    reviewCount: 18
  },
  {
    _id: "demo-2",
    name: "Paneer Tikka Bowl",
    description: "Smoky paneer, saffron rice, salad crunch and mint yoghurt.",
    price: 249,
    category: "Indian",
    image: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=900&q=80",
    averageRating: 4.6,
    reviewCount: 13
  },
  {
    _id: "demo-3",
    name: "Classic Veg Burger",
    description: "Crispy vegetable patty with cheddar, lettuce and house sauce.",
    price: 179,
    category: "Burger",
    image: "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=80",
    averageRating: 4.4,
    reviewCount: 9
  }
];

function currency(value) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value || 0);
}

function loadCart() {
  try {
    return JSON.parse(localStorage.getItem("food_cart")) || [];
  } catch {
    return [];
  }
}

export default function App() {
  const [user, setUser] = useState(getStoredUser());
  const [view, setView] = useState("home");
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [cart, setCart] = useState(loadCart());
  const [authForm, setAuthForm] = useState({ name: "", email: "", password: "", role: "user" });
  const [foodForm, setFoodForm] = useState(emptyFood);
  const [profileForm, setProfileForm] = useState({ name: "", phone: "", address: emptyAddress });
  const [filters, setFilters] = useState({ search: "", category: "" });
  const [editingId, setEditingId] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [paymentProvider, setPaymentProvider] = useState("cod");
  const [orders, setOrders] = useState([]);
  const [adminOrders, setAdminOrders] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const isAdmin = user?.role === "admin";
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalPrice = Math.max(subtotal - couponDiscount, 0);
  const visibleFoods = foods.length ? foods : seedFoods;
  const visibleCategories = categories.length ? categories : [...new Set(seedFoods.map((food) => food.category))];

  useEffect(() => {
    localStorage.setItem("food_cart", JSON.stringify(cart));
  }, [cart]);

  useEffect(() => {
    loadFoods();
  }, [filters.search, filters.category]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || "",
        phone: user.phone || "",
        address: { ...emptyAddress, ...(user.address || {}) }
      });
    }
  }, [user]);

  async function loadFoods() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set("search", filters.search);
      if (filters.category) params.set("category", filters.category);
      const data = await api(`/foods${params.toString() ? `?${params}` : ""}`);
      setFoods(data.foods || []);
      setCategories(data.categories || []);
    } catch {
      setMessage("Using demo menu until the API is connected.");
    } finally {
      setLoading(false);
    }
  }

  async function submitAuth(mode, event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const payload = mode === "register" ? authForm : { email: authForm.email, password: authForm.password };
      const data = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify(payload) });
      setSession(data.token, data.user);
      setUser(data.user);
      setAuthForm({ name: "", email: "", password: "", role: "user" });
      setView("home");
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    clearSession();
    setUser(null);
    setOrders([]);
    setAdminOrders([]);
    setView("home");
    setMessage("Logged out successfully");
  }

  function requireLogin(nextView) {
    if (!user) {
      setMessage("Please login first.");
      setView("login");
      return false;
    }
    setView(nextView);
    return true;
  }

  function requireAdminView(nextView) {
    if (!requireLogin(nextView)) return;
    if (!isAdmin) {
      setMessage("Admin access required.");
      setView("menu");
    }
  }

  async function submitFood(event) {
    event.preventDefault();
    setMessage("");

    try {
      const endpoint = editingId ? `/foods/${editingId}` : "/foods";
      const method = editingId ? "PUT" : "POST";
      const data = await api(endpoint, { method, body: JSON.stringify(foodForm) });
      setMessage(data.message);
      setFoodForm(emptyFood);
      setEditingId("");
      await loadFoods();
      setView("menu");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function deleteFood(id) {
    if (id.startsWith("demo-")) {
      setMessage("Demo items cannot be deleted. Add your own item after logging in as admin.");
      return;
    }

    try {
      const data = await api(`/foods/${id}`, { method: "DELETE" });
      setMessage(data.message);
      await loadFoods();
    } catch (error) {
      setMessage(error.message);
    }
  }

  function editFood(food) {
    if (food._id.startsWith("demo-")) {
      setMessage("Demo items are read-only. Add a new item to test editing.");
      return;
    }

    setEditingId(food._id);
    setFoodForm({
      name: food.name,
      description: food.description,
      price: String(food.price),
      category: food.category,
      image: food.image,
      imagePublicId: food.imagePublicId || ""
    });
    requireAdminView("add");
  }

  function addToCart(food) {
    setCart((items) => {
      const existing = items.find((item) => item._id === food._id);
      if (existing) return items.map((item) => item._id === food._id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...items, { ...food, quantity: 1 }];
    });
    setMessage(`${food.name} added to cart`);
  }

  function changeQuantity(id, delta) {
    setCart((items) => items
      .map((item) => item._id === id ? { ...item, quantity: item.quantity + delta } : item)
      .filter((item) => item.quantity > 0));
  }

  async function saveProfile(event) {
    event.preventDefault();
    try {
      const data = await api("/auth/profile", { method: "PUT", body: JSON.stringify(profileForm) });
      setSession(localStorage.getItem("food_token"), data.user);
      setUser(data.user);
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function verifyEmail() {
    try {
      const data = await api("/auth/verify-email", { method: "POST" });
      setSession(localStorage.getItem("food_token"), data.user);
      setUser(data.user);
      setMessage(data.message);
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function applyCoupon() {
    try {
      const data = await api("/coupons/validate", {
        method: "POST",
        body: JSON.stringify({ code: couponCode, subtotal })
      });
      setCouponDiscount(data.discount || 0);
      setMessage(data.message);
    } catch (error) {
      setCouponDiscount(0);
      setMessage(error.message);
    }
  }

  async function placeOrder() {
    if (!requireLogin("cart")) return;
    try {
      await api("/payments/intent", {
        method: "POST",
        body: JSON.stringify({ provider: paymentProvider, amount: totalPrice })
      });
      const data = await api("/orders", {
        method: "POST",
        body: JSON.stringify({
          items: cart,
          deliveryAddress: profileForm.address,
          paymentProvider,
          couponCode
        })
      });
      setCart([]);
      setCouponCode("");
      setCouponDiscount(0);
      setMessage(data.message);
      await loadOrders();
      setView("orders");
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function loadOrders() {
    if (!user) return;
    try {
      const data = await api("/orders/my");
      setOrders(data.orders || []);
      if (isAdmin) {
        const adminData = await api("/orders");
        setAdminOrders(adminData.orders || []);
      }
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function updateOrderStatus(id, status) {
    try {
      const data = await api(`/orders/${id}/status`, { method: "PUT", body: JSON.stringify({ status }) });
      setMessage(data.message);
      await loadOrders();
    } catch (error) {
      setMessage(error.message);
    }
  }

  async function saveReview(food, rating, comment) {
    if (!requireLogin("menu")) return;
    if (food._id.startsWith("demo-")) {
      setMessage("Reviews are saved for database food items. Demo cards show sample ratings.");
      return;
    }

    try {
      const data = await api(`/foods/${food._id}/reviews`, { method: "POST", body: JSON.stringify({ rating, comment }) });
      setMessage(data.message);
      await loadFoods();
    } catch (error) {
      setMessage(error.message);
    }
  }

  const page = useMemo(() => {
    if (view === "login") return <Auth title="Login" mode="login" form={authForm} setForm={setAuthForm} onSubmit={submitAuth} loading={loading} />;
    if (view === "register") return <Auth title="Create account" mode="register" form={authForm} setForm={setAuthForm} onSubmit={submitAuth} loading={loading} />;
    if (view === "menu") return <Menu foods={visibleFoods} categories={visibleCategories} filters={filters} setFilters={setFilters} addToCart={addToCart} editFood={editFood} deleteFood={deleteFood} saveReview={saveReview} user={user} />;
    if (view === "add") return <FoodForm foodForm={foodForm} setFoodForm={setFoodForm} onSubmit={submitFood} editing={Boolean(editingId)} />;
    if (view === "profile") return <Profile user={user} form={profileForm} setForm={setProfileForm} saveProfile={saveProfile} verifyEmail={verifyEmail} />;
    if (view === "orders") return <Orders orders={orders} adminOrders={adminOrders} isAdmin={isAdmin} loadOrders={loadOrders} updateOrderStatus={updateOrderStatus} />;
    if (view === "cart") return <Cart items={cart} subtotal={subtotal} discount={couponDiscount} total={totalPrice} couponCode={couponCode} setCouponCode={setCouponCode} applyCoupon={applyCoupon} paymentProvider={paymentProvider} setPaymentProvider={setPaymentProvider} placeOrder={placeOrder} changeQuantity={changeQuantity} remove={(id) => setCart(cart.filter((item) => item._id !== id))} clear={() => setCart([])} />;
    return <HomePage setView={setView} requireAdminView={requireAdminView} featured={visibleFoods.slice(0, 3)} addToCart={addToCart} />;
  }, [view, authForm, foodForm, editingId, visibleFoods, visibleCategories, filters, cart, subtotal, couponDiscount, totalPrice, couponCode, paymentProvider, loading, user, orders, adminOrders, isAdmin, profileForm]);

  return (
    <main>
      <nav className="navbar">
        <button className="brand" onClick={() => setView("home")}><ChefHat size={28} /> QuickBite</button>
        <div className="nav-links">
          <button onClick={() => setView("home")}><Home size={18} /> Home</button>
          <button onClick={() => setView("menu")}><Utensils size={18} /> Menu</button>
          <button onClick={() => requireAdminView("add")}><CirclePlus size={18} /> Add Food</button>
          <button onClick={() => setView("cart")}><ShoppingCart size={18} /> Cart <span>{totalItems}</span></button>
          {user && <button onClick={() => { loadOrders(); setView("orders"); }}><PackageCheck size={18} /> Orders</button>}
          {user && <button onClick={() => setView("profile")}><UserRound size={18} /> Profile</button>}
          {user ? (
            <>
              <strong>{isAdmin ? "Admin" : "Hi"}, {user.name}</strong>
              <button onClick={logout}><LogOut size={18} /> Logout</button>
            </>
          ) : (
            <>
              <button onClick={() => setView("login")}><LogIn size={18} /> Login</button>
              <button className="register" onClick={() => setView("register")}>Register</button>
            </>
          )}
        </div>
      </nav>

      {message && <p className="notice">{message}</p>}
      {loading && <p className="notice muted">Loading fresh menu data...</p>}
      {page}
    </main>
  );
}

function HomePage({ setView, requireAdminView, featured, addToCart }) {
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Food Delivery Web Application</p>
          <h1>Fresh meals, secure ordering, admin control, and customer history.</h1>
          <p>Browse dishes, search categories, apply coupons, place orders, manage addresses, review meals, and run admin menu workflows from one MERN stack app.</p>
          <div className="hero-actions">
            <button className="primary" onClick={() => setView("menu")}>View Menu</button>
            <button className="secondary" onClick={() => requireAdminView("add")}>Admin Add Food</button>
          </div>
        </div>
      </section>
      <section className="section">
        <div className="section-title">
          <p className="eyebrow">Popular now</p>
          <h2>Featured dishes</h2>
        </div>
        <div className="food-grid">
          {featured.map((food) => <FoodCard key={food._id} food={food} addToCart={addToCart} compact />)}
        </div>
      </section>
    </>
  );
}

function Auth({ title, mode, form, setForm, onSubmit, loading }) {
  return (
    <section className="auth-shell">
      <form className="panel form-panel" onSubmit={(event) => onSubmit(mode, event)}>
        <p className="eyebrow">Secure access</p>
        <h1>{title}</h1>
        {mode === "register" && (
          <>
            <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label>
            <label>Role<select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value })}><option value="user">User</option><option value="admin">Admin</option></select></label>
          </>
        )}
        <label>Email<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label>
        <label>Password<input type="password" minLength="6" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} required /></label>
        <button className="primary" disabled={loading}>{loading ? "Please wait..." : title}</button>
      </form>
    </section>
  );
}

function Menu({ foods, categories, filters, setFilters, addToCart, editFood, deleteFood, saveReview, user }) {
  return (
    <section className="section">
      <div className="section-title">
        <p className="eyebrow">Menu</p>
        <h1>Explore food items</h1>
      </div>
      <div className="toolbar">
        <label><Search size={18} /> Search<input value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} placeholder="Pizza, paneer, burger" /></label>
        <label>Category<select value={filters.category} onChange={(event) => setFilters({ ...filters, category: event.target.value })}><option value="">All categories</option>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
      </div>
      <div className="food-grid">
        {foods.map((food) => (
          <FoodCard key={food._id} food={food} addToCart={addToCart} editFood={editFood} deleteFood={deleteFood} saveReview={saveReview} user={user} />
        ))}
      </div>
    </section>
  );
}

function FoodCard({ food, addToCart, editFood, deleteFood, saveReview, user, compact = false }) {
  const [rating, setRating] = useState("5");
  const [comment, setComment] = useState("");
  return (
    <article className="food-card">
      <img src={food.image} alt={food.name} />
      <div className="food-body">
        <span className="category">{food.category}</span>
        <h3>{food.name}</h3>
        <p>{food.description}</p>
        <div className="rating"><Star size={16} /> {(food.averageRating || 0).toFixed(1)} ({food.reviewCount || 0})</div>
        <div className="card-footer">
          <strong>{currency(food.price)}</strong>
          <button className="green" onClick={() => addToCart(food)}><ShoppingCart size={17} /> Add</button>
        </div>
        {!compact && user && (
          <div className="review-row">
            <select value={rating} onChange={(event) => setRating(event.target.value)}><option value="5">5 stars</option><option value="4">4 stars</option><option value="3">3 stars</option><option value="2">2 stars</option><option value="1">1 star</option></select>
            <input value={comment} onChange={(event) => setComment(event.target.value)} placeholder="Review" />
            <button className="secondary small" onClick={() => saveReview(food, Number(rating), comment)}>Save Review</button>
          </div>
        )}
        {!compact && user?.role === "admin" && (
          <div className="admin-actions">
            <button className="blue" onClick={() => editFood(food)}><Edit3 size={16} /> Edit</button>
            <button className="red" onClick={() => deleteFood(food._id)}><Trash2 size={16} /> Delete</button>
          </div>
        )}
      </div>
    </article>
  );
}

function FoodForm({ foodForm, setFoodForm, onSubmit, editing }) {
  return (
    <section className="auth-shell">
      <form className="panel form-panel large" onSubmit={onSubmit}>
        <p className="eyebrow">Admin protected page</p>
        <h1>{editing ? "Edit food item" : "Add food item"}</h1>
        <label>Food Name<input value={foodForm.name} onChange={(event) => setFoodForm({ ...foodForm, name: event.target.value })} required /></label>
        <label>Description<textarea value={foodForm.description} onChange={(event) => setFoodForm({ ...foodForm, description: event.target.value })} required /></label>
        <div className="form-row">
          <label>Price<input type="number" min="0" value={foodForm.price} onChange={(event) => setFoodForm({ ...foodForm, price: event.target.value })} required /></label>
          <label>Category<input value={foodForm.category} onChange={(event) => setFoodForm({ ...foodForm, category: event.target.value })} required /></label>
        </div>
        <label>Image URL or Cloudinary URL<input type="url" value={foodForm.image} onChange={(event) => setFoodForm({ ...foodForm, image: event.target.value })} required /></label>
        <label>Cloudinary Public ID<input value={foodForm.imagePublicId} onChange={(event) => setFoodForm({ ...foodForm, imagePublicId: event.target.value })} placeholder="Optional" /></label>
        <button className="primary">{editing ? "Update food" : "Add food"}</button>
      </form>
    </section>
  );
}

function Profile({ user, form, setForm, saveProfile, verifyEmail }) {
  return (
    <section className="auth-shell">
      <form className="panel form-panel large" onSubmit={saveProfile}>
        <p className="eyebrow">User profile</p>
        <h1>Profile and delivery address</h1>
        <div className="status-row"><span>{user?.emailVerified ? "Email verified" : "Email not verified"}</span><button type="button" className="secondary small" onClick={verifyEmail}>Verify Email</button></div>
        <label>Name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
        <label>Phone<input value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /></label>
        <label>Address Line<input value={form.address.line1} onChange={(event) => setForm({ ...form, address: { ...form.address, line1: event.target.value } })} /></label>
        <div className="form-row">
          <label>City<input value={form.address.city} onChange={(event) => setForm({ ...form, address: { ...form.address, city: event.target.value } })} /></label>
          <label>State<input value={form.address.state} onChange={(event) => setForm({ ...form, address: { ...form.address, state: event.target.value } })} /></label>
        </div>
        <label>Pincode<input value={form.address.pincode} onChange={(event) => setForm({ ...form, address: { ...form.address, pincode: event.target.value } })} /></label>
        <button className="primary">Save Profile</button>
      </form>
    </section>
  );
}

function Cart({ items, subtotal, discount, total, couponCode, setCouponCode, applyCoupon, paymentProvider, setPaymentProvider, placeOrder, changeQuantity, remove, clear }) {
  return (
    <section className="section cart-section">
      <div className="section-title">
        <p className="eyebrow">Cart</p>
        <h1>Your order</h1>
      </div>
      <div className="cart-layout">
        <div className="cart-list">
          {items.map((item) => (
            <article className="cart-item" key={item._id}>
              <img src={item.image} alt={item.name} />
              <div><h3>{item.name}</h3><p>{currency(item.price)}</p></div>
              <div className="quantity">
                <button onClick={() => changeQuantity(item._id, -1)}><Minus size={16} /></button>
                <strong>{item.quantity}</strong>
                <button onClick={() => changeQuantity(item._id, 1)}><CirclePlus size={16} /></button>
              </div>
              <button className="red icon" onClick={() => remove(item._id)}><Trash2 size={16} /></button>
            </article>
          ))}
          {!items.length && <p className="empty">Your cart is empty.</p>}
        </div>
        <aside className="panel summary">
          <BadgeIndianRupee size={28} />
          <span>Subtotal</span><strong>{currency(subtotal)}</strong>
          <div className="coupon-row"><TicketPercent size={18} /><input value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Coupon code" /><button className="blue small" onClick={applyCoupon}>Apply</button></div>
          <span>Discount: {currency(discount)}</span>
          <span>Payment</span>
          <select value={paymentProvider} onChange={(event) => setPaymentProvider(event.target.value)}><option value="cod">Cash on Delivery</option><option value="stripe">Stripe demo</option><option value="razorpay">Razorpay demo</option></select>
          <strong>{currency(total)}</strong>
          <button className="green" onClick={placeOrder} disabled={!items.length}><CreditCard size={18} /> Place Order</button>
          <button className="red" onClick={clear} disabled={!items.length}>Clear Cart</button>
        </aside>
      </div>
    </section>
  );
}

function Orders({ orders, adminOrders, isAdmin, loadOrders, updateOrderStatus }) {
  const list = isAdmin ? adminOrders : orders;
  return (
    <section className="section">
      <div className="section-title">
        <p className="eyebrow">{isAdmin ? "Admin dashboard" : "Order history"}</p>
        <h1>{isAdmin ? "All customer orders" : "My orders"}</h1>
      </div>
      <button className="primary" onClick={loadOrders}>Refresh Orders</button>
      <div className="order-list">
        {list.map((order) => (
          <article className="panel order-card" key={order._id}>
            <div><strong>{currency(order.total)}</strong><span>{order.status}</span><span>{order.paymentProvider} / {order.paymentStatus}</span></div>
            <p>{order.items.map((item) => `${item.name} x${item.quantity}`).join(", ")}</p>
            {isAdmin && (
              <select value={order.status} onChange={(event) => updateOrderStatus(order._id, event.target.value)}>
                <option value="placed">Placed</option>
                <option value="preparing">Preparing</option>
                <option value="out-for-delivery">Out for delivery</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            )}
          </article>
        ))}
        {!list.length && <p className="empty">No orders yet.</p>}
      </div>
    </section>
  );
}
