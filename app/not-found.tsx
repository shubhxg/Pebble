import Link from "next/link";

export default function NotFound() {
  return (
    <div className="none" style={{ marginTop: 40 }}>
      <b>This page doesn’t exist</b>
      The link may be old. Every tool is on the home page.
      <br />
      <Link className="btn pri" href="/">
        Go to Home
      </Link>
    </div>
  );
}
