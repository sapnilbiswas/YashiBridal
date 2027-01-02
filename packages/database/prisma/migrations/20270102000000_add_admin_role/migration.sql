-- Add scoped ADMIN role (Catalogue + Marketing, without Storefront or Super Admin controls)
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'ADMIN';
