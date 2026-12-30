import { supabase } from "../lib/supabase";
import { readLocalFile } from "./readLocalFile";

/**
 * Saves a picked photo in the person's own folder and returns its public link. Every upload is a
 * new file: the storage rules let nobody replace one, and a new link never shows an old picture.
 */
export async function uploadPhoto(bucket: "avatars" | "event-covers", localUri: string): Promise<{ url: string } | { error: string }> {
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!userId) return { error: "Sign in again to add a photo." };

    const bytes = await readLocalFile(localUri);
    if (bytes.byteLength === 0) return { error: "This photo could not be read. Choose another one." };

    const png = /\.png($|\?)|^data:image\/png/i.test(localUri);
    const path = `${userId}/${Date.now()}.${png ? "png" : "jpg"}`;
    const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: png ? "image/png" : "image/jpeg" });
    if (error) {
      if (__DEV__) console.warn("[uploadPhoto]", bucket, error.message);
      return { error: /size|large/i.test(error.message) ? "This photo is too big. Choose one under 10 MB." : "Check your connection and try again." };
    }
    return { url: supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl };
  } catch (err) {
    if (__DEV__) console.warn("[uploadPhoto]", bucket, err);
    return { error: "Check your connection and try again." };
  }
}
