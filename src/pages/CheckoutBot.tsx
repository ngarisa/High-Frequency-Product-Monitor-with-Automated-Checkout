import PaymentSettings from "../components/PaymentSettings";
import QuickCheckout from "../components/QuickCheckout";

export default function CheckoutBot() {
  return (
    <div className="p-6 space-y-8">
      <h1 className="text-2xl font-bold">Checkout Bot Control</h1>

      <section>
        <h2 className="text-xl font-semibold mb-2">Payment Settings</h2>
        <PaymentSettings />
      </section>

      <section>
        <h2 className="text-xl font-semibold mb-2">Quick Checkout</h2>
        <QuickCheckout />
      </section>
    </div>
  );
}