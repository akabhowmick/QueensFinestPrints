import { z } from "zod";
import {
  MAX_CUSTOMIZATION_LENGTH,
  MAX_DESIGN_NOTE_LENGTH,
  US_STATE_CODES,
  ZIP_PATTERN,
} from "../../../shared/address";
import { MAX_QUANTITY_PER_ITEM } from "../../../shared/pricing";

const text = (max: number) => z.string().trim().min(1).max(max);

export const AddressSchema = z
  .object({
    addressLine1: text(200),
    city: text(100),
    state: z.enum(US_STATE_CODES),
    zipCode: z.string().trim().regex(new RegExp(`^${ZIP_PATTERN}$`)),
  })
  .strict();

export const CustomerSchema = AddressSchema.extend({
  firstName: text(100),
  lastName: text(100),
  email: z.email().max(254),
  phone: text(40),
  addressLine2: z.string().trim().max(200),
}).strict();

// Deliberately .strict() at every level: an extra price/amount/total/currency
// field anywhere in the body must fail validation rather than be silently
// dropped, since a client that includes one of those fields is exactly the
// tampering attempt this endpoint exists to reject.
export const CreateOrderSchema = z
  .object({
    orderNumber: z.uuid(),
    customer: CustomerSchema,
    designNote: z.string().trim().max(MAX_DESIGN_NOTE_LENGTH).optional(),
    items: z
      .array(
        z
          .object({
            id: z.string().min(1),
            quantity: z.number().int().min(1).max(MAX_QUANTITY_PER_ITEM),
            customizations: z
              .array(
                z
                  .object({
                    name: z.string().max(100),
                    value: z.string().max(MAX_CUSTOMIZATION_LENGTH),
                  })
                  .strict()
              )
              .max(10),
          })
          .strict()
      )
      .min(1),
  })
  .strict();

export type Customer = z.infer<typeof CustomerSchema>;
export type CreateOrderRequest = z.infer<typeof CreateOrderSchema>;
