export function Night() {
  return (
    <div className="night" aria-hidden="true">
      {Array.from({ length: 64 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.75) % 100) + "%",
            top: ((i * i * 13.71) % 98) + "%",
            animationDelay: -i * 1.317 + "s",
          }}
        />
      ))}
      {[false, true].map((right, i) => (
        <svg
          className={"ornament o" + i}
          key={i}
          viewBox="0 0 128 210"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        >
          <path d="M64 0v80m-8 12V80h16v12M64 77C16 56 42 41 64 77c21-36 49-20 0 0Z" />
          <circle
            cx="64"
            cy="142"
            r="52"
            fill={right ? "#812f3c" : "#13483c"}
          />
          <circle
            cx="64"
            cy="142"
            r="47"
            strokeDasharray="1 4"
            strokeWidth="2"
          />
          {right ? (
            <g transform="translate(64 142)">
              {Array.from({ length: 8 }, (_, j) => (
                <path
                  key={j}
                  transform={"rotate(" + 45 * j + ")"}
                  d="M0 0V-38M-8-29l8 8 8-8M-6-18l6 6 6-6"
                />
              ))}
            </g>
          ) : (
            <>
              <path d="M64 101Q2 142 64 183q62-41 0-82M64 101q-22 41 0 82 22-41 0-82M22 142h84" />
              <circle cx="64" cy="142" r="6" fill="currentColor" />
            </>
          )}
        </svg>
      ))}
      <svg
        className="village"
        viewBox="0 0 1440 220"
        fill="#082e29"
        preserveAspectRatio="none"
      >
        <defs>
          <path
            id="fir"
            d="M0 0l-25 52 12-4-23 43 17-5-29 48 45-7v17h6v-17l45 7-29-48 17 5-23-43 12 4Z"
          />
        </defs>
        <path
          d="M0 66Q160 85 275 146T760 176Q1080 205 1440 56V220H0Z"
          fill="#226052"
        />
        {Array.from({ length: 48 }, (_, i) => (
          <use
            key={i}
            href="#fir"
            fill="#164a40"
            transform={
              "translate(" +
              i * 31 +
              " " +
              (165 -
                115 * Math.pow(Math.abs(i - 23) / 23, 3) -
                30 * Math.sin(i * 132) +
                8 * Math.cos(i * 4)) +
              ") scale(" +
              (0.25 + (i % 5) * 0.1) +
              ")"
            }
          />
        ))}
        <g transform="translate(1160 76)">
          <path d="M0 100V52L18 17l18 35v48M36 100V67h65l-17-25H31" />
          <path stroke="#efce92" strokeWidth="3" d="M18 22V0M11 7h14" />
          <path
            fill="#ffdc98"
            d="M15 49h6v11h-6zm0 25h6v20h-6zm36-2h7v12h-7zm17 0h7v12h-7z"
          />
        </g>
        <path d="M0 110Q500 260 1100 173L1440 119V220H0Z" />
        {[24, 114, 172, 253, 315, 988, 1076, 1278, 1340, 1420].map((x, i) => (
          <use
            key={x}
            href="#fir"
            transform={
              "translate(" +
              x +
              " " +
              (x < 60 || x > 1380 ? 10 : 68 + (i % 3) * 26) +
              ") scale(" +
              (x < 60 || x > 1380 ? 1.3 : 0.8) +
              ")"
            }
          />
        ))}
      </svg>
    </div>
  );
}
