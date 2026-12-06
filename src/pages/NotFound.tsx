import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import img404 from "@/assets/404.png";

const NotFound = () => {
  const location = useLocation();

  // Unknown URLs must never be indexed (the host serves index.html with 200 for every path).
  useEffect(() => {
    document.title = "Page Not Found | Stories by Foot";
    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement("meta");
      robots.setAttribute("name", "robots");
      document.head.appendChild(robots);
    }
    robots.setAttribute("content", "noindex, follow");
  }, [location.pathname]);

  useEffect(() => {
    // Only log error for truly non-existent routes, not protected routes
    const protectedRoutes = ["/dashboard", "/admin/dashboard"];
    if (!protectedRoutes.includes(location.pathname)) {
      console.error(
        "404 Error: User attempted to access non-existent route:",
        location.pathname
      );
    }
  }, [location.pathname]);

  return (
    <>
      <style>{`
        .notfound-page {
          min-height: 100vh;
          background: #f7f7f7;
          display: flex;
          justify-content: center;
          align-items: flex-start;
          overflow: hidden;
          font-family: Arial, sans-serif;
          padding-bottom: 48px;
        }

        .notfound-inner {
          width: 100%;
          text-align: center;
        }

        .notfound-page .error-img {
          width: 520px;
          max-width: 95%;
          display: block;
          margin: 0 auto;
          animation: notfound-float 4s ease-in-out infinite;
        }

        @keyframes notfound-float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-10px); }
        }

        .notfound-page .title {
          margin-top: 60px;
          font-size: 22px;
          font-weight: bold;
          letter-spacing: 6px;
          color: #48507a;
        }

        .notfound-page .btn {
          display: inline-block;
          margin-top: 35px;
          padding: 16px 42px;
          background: #ff912e;
          color: #fff;
          text-decoration: none;
          border-radius: 40px;
          font-size: 15px;
          transition: .3s ease;
          box-shadow: 0 10px 25px rgba(255, 145, 46, .25);
        }

        .notfound-page .btn:hover {
          transform: translateY(-4px);
        }

        @media (max-width: 768px) {
          .notfound-page .error-img {
            width: 320px;
          }

          .notfound-page .title {
            font-size: 16px;
            letter-spacing: 3px;
          }

          .notfound-page .btn {
            padding: 14px 28px;
            font-size: 14px;
          }
        }
      `}</style>

      <div className="notfound-page">
        <div className="notfound-inner">
          <img src={img404} className="error-img" alt="404" />

          <div className="title">OPPS! PAGE NOT FOUND</div>

          <Link to="/" className="btn">
            BACK TO HOME
          </Link>
        </div>
      </div>
    </>
  );
};

export default NotFound;
