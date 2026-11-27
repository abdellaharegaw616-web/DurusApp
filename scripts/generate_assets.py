import os
import math
from PIL import Image, ImageDraw, ImageFont

FOREST_GREEN = (20, 83, 45, 255)       # #14532D
DEEP_GREEN   = (10, 48, 26, 255)       # Darker accent
WARM_CREAM   = (248, 245, 236, 255)    # #F8F5EC
GOLD         = (200, 169, 81, 255)     # #C8A951
GOLD_LIGHT   = (226, 199, 120, 255)    # Shimmer gold
DARK_TEXT    = (31, 41, 55, 255)       # #1F2937
WHITE        = (255, 255, 255, 255)
TRANSPARENT  = (0, 0, 0, 0)

def draw_crescent_and_star(draw, center_x, center_y, radius, color):
    # Outer circle of crescent
    draw.ellipse(
        [center_x - radius, center_y - radius, center_x + radius, center_y + radius],
        fill=color
    )
    # Inner cutout to form crescent
    cut_offset_x = radius * 0.35
    cut_offset_y = -radius * 0.05
    cut_radius = radius * 0.82
    draw.ellipse(
        [
            center_x - cut_radius + cut_offset_x,
            center_y - cut_radius + cut_offset_y,
            center_x + cut_radius + cut_offset_x,
            center_y + cut_radius + cut_offset_y
        ],
        fill=FOREST_GREEN
    )
    # Star inside/near crescent
    star_x = center_x + radius * 0.55
    star_y = center_y - radius * 0.1
    star_r = radius * 0.28
    points = []
    for i in range(10):
        r = star_r if i % 2 == 0 else star_r * 0.45
        angle = i * math.pi / 5 - math.pi / 2
        points.append((star_x + r * math.cos(angle), star_y + r * math.sin(angle)))
    draw.polygon(points, fill=color)

def draw_open_book(draw, cx, cy, width, height, page_color, line_color):
    half_w = width / 2
    spine_depth = height * 0.2
    
    # Left page curve
    left_pts = [
        (cx, cy + spine_depth * 0.3),                 # Top center (spine)
        (cx - half_w * 0.5, cy - height * 0.3),       # Top left curve peak
        (cx - half_w, cy - height * 0.1),             # Top left corner
        (cx - half_w, cy + height * 0.7),             # Bottom left corner
        (cx - half_w * 0.5, cy + height * 0.5),       # Bottom left curve
        (cx, cy + height * 0.85)                      # Bottom center (spine)
    ]
    # Right page curve
    right_pts = [
        (cx, cy + spine_depth * 0.3),
        (cx + half_w * 0.5, cy - height * 0.3),
        (cx + half_w, cy - height * 0.1),
        (cx + half_w, cy + height * 0.7),
        (cx + half_w * 0.5, cy + height * 0.5),
        (cx, cy + height * 0.85)
    ]
    
    # Draw book pages
    draw.polygon(left_pts, fill=page_color, outline=line_color)
    draw.polygon(right_pts, fill=page_color, outline=line_color)
    
    # Page text lines (left)
    for i in range(3):
        ly = cy + (i * height * 0.18) + height * 0.08
        lw = half_w * 0.65
        draw.line([(cx - half_w * 0.8, ly), (cx - half_w * 0.2, ly - height * 0.04)], fill=line_color, width=max(2, int(height * 0.03)))
        
    # Page text lines (right)
    for i in range(3):
        ly = cy + (i * height * 0.18) + height * 0.08
        lw = half_w * 0.65
        draw.line([(cx + half_w * 0.2, ly - height * 0.04), (cx + half_w * 0.8, ly)], fill=line_color, width=max(2, int(height * 0.03)))

    # Bookstand / Rehal base
    rehal_color = line_color
    rehal_thick = max(3, int(height * 0.05))
    # Left leg
    draw.line([(cx - half_w * 0.7, cy + height * 0.8), (cx + half_w * 0.4, cy + height * 1.25)], fill=rehal_color, width=rehal_thick)
    # Right leg
    draw.line([(cx + half_w * 0.7, cy + height * 0.8), (cx - half_w * 0.4, cy + height * 1.25)], fill=rehal_color, width=rehal_thick)

def draw_islamic_arch(draw, cx, cy, width, height, line_color, line_width):
    hw = width / 2
    # Arch path using pointed/ogee arch curve
    pts = []
    # Left base
    base_y = cy + height / 2
    top_y = cy - height / 2
    spring_y = cy - height * 0.05
    
    # Left vertical column
    pts.append((cx - hw, base_y))
    pts.append((cx - hw, spring_y))
    
    # Left arch curve up to apex
    steps = 25
    for s in range(steps + 1):
        t = s / steps
        # Ogee / pointed curve
        x = cx - hw * (1 - t)
        y = spring_y - (spring_y - top_y) * math.sin(t * math.pi / 2)
        pts.append((x, y))
        
    # Right arch curve down from apex
    for s in range(steps + 1):
        t = s / steps
        x = cx + hw * t
        y = top_y + (spring_y - top_y) * (1 - math.cos(t * math.pi / 2))
        pts.append((x, y))
        
    # Right vertical column
    pts.append((cx + hw, spring_y))
    pts.append((cx + hw, base_y))
    
    # Draw arch outline
    for i in range(len(pts) - 1):
        draw.line([pts[i], pts[i+1]], fill=line_color, width=line_width)

def generate_logo(size=1024, transparent_bg=False):
    img = Image.new("RGBA", (size, size), TRANSPARENT if transparent_bg else FOREST_GREEN)
    draw = ImageDraw.Draw(img)
    
    if not transparent_bg:
        # Subtle elegant inner border
        pad = int(size * 0.04)
        corner_r = int(size * 0.18)
        draw.rounded_rectangle(
            [pad, pad, size - pad, size - pad],
            radius=corner_r,
            outline=GOLD,
            width=max(4, int(size * 0.012))
        )
    
    cx = size // 2
    # Arch parameters
    arch_w = int(size * 0.62)
    arch_h = int(size * 0.58)
    arch_cy = int(size * 0.36)
    
    # Draw double decorative arch
    draw_islamic_arch(draw, cx, arch_cy, arch_w, arch_h, GOLD, max(4, int(size * 0.012)))
    draw_islamic_arch(draw, cx, arch_cy + int(size * 0.02), int(arch_w * 0.88), int(arch_h * 0.88), GOLD_LIGHT, max(2, int(size * 0.006)))
    
    # Crescent and Star at upper arch
    crescent_r = int(size * 0.055)
    crescent_cy = arch_cy - int(arch_h * 0.28)
    draw_crescent_and_star(draw, cx - int(crescent_r * 0.2), crescent_cy, crescent_r, GOLD)
    
    # Open book on rehal
    book_w = int(size * 0.42)
    book_h = int(size * 0.16)
    book_cy = arch_cy + int(arch_h * 0.08)
    draw_open_book(draw, cx, book_cy, book_w, book_h, WARM_CREAM, GOLD)
    
    # Typography: "نور الهدى" & "Noor Al-Huda"
    # Using default font or drawing decorative text
    try:
        font_ar = ImageFont.truetype("arial.ttf", int(size * 0.085))
        font_en = ImageFont.truetype("arial.ttf", int(size * 0.045))
    except Exception:
        font_ar = ImageFont.load_default()
        font_en = ImageFont.load_default()
        
    ar_text = "نور الهدى"
    en_text = "Noor Al-Huda"
    
    # Arabic text
    bbox_ar = draw.textbbox((0, 0), ar_text, font=font_ar)
    w_ar = bbox_ar[2] - bbox_ar[0]
    draw.text((cx - w_ar // 2, int(size * 0.72)), ar_text, font=font_ar, fill=WARM_CREAM)
    
    # English text
    bbox_en = draw.textbbox((0, 0), en_text, font=font_en)
    w_en = bbox_en[2] - bbox_en[0]
    draw.text((cx - w_en // 2, int(size * 0.84)), en_text, font=font_en, fill=GOLD)
    
    return img

def main():
    assets_dir = os.path.join(os.path.dirname(__file__), "..", "assets", "images")
    os.makedirs(assets_dir, exist_ok=True)
    
    # 1. Main app icon (1024x1024)
    print("Generating icon.png...")
    icon = generate_logo(size=1024, transparent_bg=False)
    icon.save(os.path.join(assets_dir, "icon.png"), "PNG")
    
    # 2. Splash screen icon (512x512)
    print("Generating splash-icon.png...")
    splash = generate_logo(size=512, transparent_bg=True)
    splash.save(os.path.join(assets_dir, "splash-icon.png"), "PNG")
    
    # 3. Logo (512x512)
    print("Generating logo.png...")
    logo = generate_logo(size=512, transparent_bg=False)
    logo.save(os.path.join(assets_dir, "logo.png"), "PNG")
    
    # 4. Android Adaptive Foreground (432x432, transparent)
    print("Generating android-icon-foreground.png...")
    fg = generate_logo(size=432, transparent_bg=True)
    fg.save(os.path.join(assets_dir, "android-icon-foreground.png"), "PNG")
    
    # 5. Android Adaptive Background (432x432, solid #14532D)
    print("Generating android-icon-background.png...")
    bg = Image.new("RGBA", (432, 432), FOREST_GREEN)
    bg.save(os.path.join(assets_dir, "android-icon-background.png"), "PNG")
    
    # 6. Android Monochrome (432x432)
    print("Generating android-icon-monochrome.png...")
    mono = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
    mono_draw = ImageDraw.Draw(mono)
    draw_islamic_arch(mono_draw, 216, 170, 220, 200, WHITE, 6)
    draw_open_book(mono_draw, 216, 200, 160, 60, WHITE, (0, 0, 0, 255))
    mono.save(os.path.join(assets_dir, "android-icon-monochrome.png"), "PNG")
    
    # 7. Favicon (64x64)
    print("Generating favicon.png...")
    fav = icon.resize((64, 64), Image.Resampling.LANCZOS)
    fav.save(os.path.join(assets_dir, "favicon.png"), "PNG")
    
    print("All brand assets generated successfully!")

if __name__ == "__main__":
    main()
