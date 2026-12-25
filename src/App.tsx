import "./App.css";
import { RouterProvider } from "react-router-dom";

// Context Providers
import { CartProvider } from "./providers/CartProvider";
import { CartUIProvider } from "./providers/CartUIProvider";
import { UserProvider } from "./providers/UserProvider";

// sections or components
import { Footer } from "./Components/Footer/Footer";
import { router } from "./Components/Layouts/Router";

function App() {
  return (
    <UserProvider>
      <CartProvider>
        <CartUIProvider>
          <RouterProvider router={router} />
          <Footer />
        </CartUIProvider>
      </CartProvider>
    </UserProvider>
  );
}

export default App;
