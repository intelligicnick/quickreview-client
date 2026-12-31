export type Category = { id: string; name: string };

export type Product = {
  id: string;
  categoryId: string | null;
  name: string;
  description: string | null;
  dimensions: string | null;
  imageUrl: string | null;
  priceInr: number;
};

export type Order = {
  id: string;
  status: string;
  designName: string;
  quantity: number;
  amountInr: number;
  phoneNumber: string;
  productName: string | null;
  pendingPaymentId: string | null;
  createdAt: string;
};

export type Hub = {
  businessName: string;
  categories: Category[];
  products: Product[];
  orders: Order[];
};
