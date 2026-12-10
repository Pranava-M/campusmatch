package com.campusmatch.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * When the React build is bundled into the jar (see the Dockerfile), browser
 * routes such as /app/search must return index.html so React can handle them.
 */
@Controller
public class SpaController {

    @GetMapping({"/login", "/register", "/app", "/app/**"})
    public String forwardToApp() {
        return "forward:/index.html";
    }
}
