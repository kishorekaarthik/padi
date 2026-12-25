import { useEffect, useState } from "react";

/** Shows a small photo, and lets go of it when this screen closes. */
export function PhotoPreview({ photo }: { photo: Blob }) {
  const [address, setAddress] = useState("");
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    setAddress(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  return address ? <img className="photo-preview" src={address} alt="" /> : null;
}
