package com.caradvice.config;

import jakarta.servlet.Filter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** @author Robert Andersson Kopler */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${cors.allowed.origins:https://elitrobban.se,http://localhost:8080,http://localhost:3000}")
    private String[] allowedOrigins;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("Authorization", "Content-Type", "Stripe-Signature")
                .allowCredentials(false)
                .maxAge(3600);
        // Appmanifesten (static/app/) hamtas av webblasaren over domangransen fran
        // WordPress-sidorna. Utan CORS gar sidorna inte att installera som appar.
        registry.addMapping("/app/**")
                .allowedOrigins(allowedOrigins)
                .allowedMethods("GET", "HEAD")
                .allowCredentials(false)
                .maxAge(3600);
    }

    @Bean
    public FilterRegistrationBean<Filter> securityHeadersFilter() {
        FilterRegistrationBean<Filter> bean = new FilterRegistrationBean<>();
        bean.setFilter((request, response, chain) -> {
            HttpServletResponse res = (HttpServletResponse) response;
            res.setHeader("X-Frame-Options", "SAMEORIGIN");
            res.setHeader("X-Content-Type-Options", "nosniff");
            res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
            res.setHeader("X-XSS-Protection", "0");
            res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
            // Upphovsmarkering pa varje svar, aven statiska filer: den foljer med tjansten ut
            // pa natet och gar inte att tvatta bort genom att bara redigera kallkodshuvudena.
            // Se Authorship for vad markeringen skyddar och vad den inte gor.
            res.setHeader("X-Author", Authorship.AUTHOR);
            chain.doFilter(request, response);
        });
        bean.addUrlPatterns("/*");
        bean.setOrder(1);
        return bean;
    }
}
