import { z } from 'zod'

export const MetricInputSchema = z.object({ cid: z.string().min(1), passphrase: z.string().optional(), force: z.boolean().optional() })

export type MetricInput = z.infer<typeof MetricInputSchema>

export default { MetricInputSchema }
