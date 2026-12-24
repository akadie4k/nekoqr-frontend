import { ShortenPanel } from "@/components/ShortenPanel";
import { Container } from "@/components/ui";

export default function Home() {
  return (
    <section className="pt-10 lg:pt-[72px]">
      <Container>
        <ShortenPanel
          intro={
            <>
              {/* Thai stacks vowels and tone marks above the letters, so two-line headings need a tall line height */}
              <h1 className="text-[clamp(2.1rem,5.2vw,3.9rem)] leading-[1.75] font-semibold tracking-[-0.01em]">
                ให้น้องแมวส้ม
                <br />
                ย่อลิงก์ให้สั้น
              </h1>
              <p className="mt-4 max-w-[520px] text-lg leading-[1.75] text-ink-soft">
                วางลิงก์แล้วรับลิงก์สั้นพร้อม QR code ไปแชร์ได้ทันที แถมดูยอดคลิกย้อนหลังได้
              </p>
            </>
          }
        />
      </Container>
    </section>
  );
}
