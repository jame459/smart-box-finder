import { NextResponse, type NextRequest } from "next/server";

// ຈັບ URL ທີ່ percent-encoding ພັງ (ເຊັ່ນ /boxes/%zz, /boxes/%E0) ກ່ອນເຖິງ route — ບໍ່ດັ່ງນັ້ນ Next ຕອບ 500 text/plain
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  try {
    decodeURIComponent(pathname);
    return NextResponse.next();
  } catch {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "bad url", field: "code" }, { status: 400 });
    }
    return NextResponse.redirect(new URL("/boxes/%20", request.url));
  }
}

export const config = {
  matcher: ["/boxes/:path*", "/api/boxes/:path*"],
};
