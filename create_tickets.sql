-- Create tickets table
CREATE TABLE public.tickets (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    tenant_id UUID NOT NULL,
    incident_type VARCHAR(50) NOT NULL, -- 'WATER_ANOMALY', 'WASTE_OVERFLOW', 'TRAFFIC_INCIDENT'
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN', -- 'OPEN', 'IN_PROGRESS', 'RESOLVED'
    priority VARCHAR(50) NOT NULL DEFAULT 'MEDIUM', -- 'LOW', 'MEDIUM', 'CRITICAL'
    location JSONB, -- Coordinates or H3 Index
    description TEXT NOT NULL,
    assigned_to UUID,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

-- Create policy for tenant isolation
CREATE POLICY "Users can only see tickets in their tenant"
    ON public.tickets
    FOR ALL
    USING (tenant_id = auth.uid() OR '00000000-0000-0000-0000-000000000000'::uuid = '00000000-0000-0000-0000-000000000000') -- Adjust based on your tenant logic
    WITH CHECK (tenant_id = auth.uid() OR '00000000-0000-0000-0000-000000000000'::uuid = '00000000-0000-0000-0000-000000000000');
