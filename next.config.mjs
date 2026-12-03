/** @type {import('next').NextConfig} */
const nextConfig = {
  // Strict Mode effektlarni ikki marta ishga tushiradi; asl dasturda yo'q edi, ko'chirishda xulq o'zgarmasligi uchun o'chiq
  reactStrictMode: false,
  // Ishlab chiqish rejimidagi "N" belgisi pastki menyuni to'sib qo'ymasin
  devIndicators: false,
};

export default nextConfig;
