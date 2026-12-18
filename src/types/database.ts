export type OrderSource = 'WhatsApp' | 'Instagram' | 'Call' | 'Swiggy/Zomato'
export type DeliveryType = 'Pickup' | 'Delivery'
export type OrderStatus = 'Confirmed' | 'Delivered' | 'Cancelled'
export type PaymentMethod = 'UPI' | 'Cash'

export interface Order {
  id: string
  baker_id: string
  customer_name: string
  customer_phone: string
  order_source: OrderSource
  flavour: string
  weight: string
  is_eggless: boolean
  theme_notes: string
  delivery_date: string
  delivery_time: string
  delivery_type: DeliveryType
  delivery_address?: string | null
  status: OrderStatus
  total_amount: number
  advance_paid: number
  payment_method: PaymentMethod
  reference_images: string[]
  final_image_url: string | null
  created_at: string
}

export type OrderInsert = Omit<Order, 'id' | 'baker_id' | 'created_at'>
export type OrderUpdate = Partial<OrderInsert>

export interface Recipe {
  id: string
  baker_id: string
  flavour_name: string
  weight: string
  ingredients: string
  baking_notes: string
  created_at: string
}

export type RecipeInput = Pick<Recipe, 'flavour_name' | 'weight' | 'ingredients' | 'baking_notes'>
