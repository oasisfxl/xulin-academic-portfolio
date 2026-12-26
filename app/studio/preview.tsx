"use server";
import { isAdminRequest } from "@/lib/admin-auth";
import { MdxContent } from "@/components/mdx/MdxContent";
export async function previewDocument(source: string) {
  if (!(await isAdminRequest())) return { error: "Sign in again." };
  try {
    return { view: await MdxContent({ source, preview: true }) };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Invalid document",
    };
  }
}
