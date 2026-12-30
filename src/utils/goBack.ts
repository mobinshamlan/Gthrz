import { router } from "expo-router";

/** Back, or home when the page was opened from a link and there is nothing to go back to. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}
