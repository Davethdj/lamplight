// The camera tab never shows a page of its own (see _layout.tsx); a link here lands on Today.
import { Redirect } from 'expo-router';

export default function Capture() {
  return <Redirect href="/" />;
}
